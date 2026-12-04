import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { FUNNELS } from "@/config";
import type { Answers, FunnelConfig } from "@/config/types";
import { isFreeMail, normalizeUrl, validateAll, validateField } from "@/lib/validate";

export const runtime = "nodejs";

// shortcut: in-memory limiter is per-instance; swap for Redis/Upstash/Vercel KV if you run many instances.
const hits = new Map<string, number[]>();
const limited = (ip: string) => {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now); hits.set(ip, recent);
  return recent.length > 30;
};

const str = (v: unknown, n = 200) => (typeof v === "string" ? v.slice(0, n) : undefined);
const ATTR_KEYS = ["campaign", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid", "referrer", "landingPath", "firstTouchAt"];
const fail = (error: string, status: number, extra: object = {}) => NextResponse.json({ error, ...extra }, { status });

/** Same-origin requests only (plus an explicit allow-list for when the funnels are embedded on another Flintolabs domain). */
function originOk(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser callers (curl, server-to-server) carry no Origin
  try {
    const host = new URL(origin).host;
    return host === req.headers.get("host") || (process.env.LEAD_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).includes(origin);
  } catch { return false; }
}

// ───────── sinks ─────────
const webhookUrl = (f: "b2c" | "b2b") => (f === "b2c" ? process.env.LEAD_WEBHOOK_URL_B2C : process.env.LEAD_WEBHOOK_URL_B2B) || process.env.LEAD_WEBHOOK_URL;

async function toWebhook(url: string, payload: object) {
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (process.env.LEAD_WEBHOOK_SECRET) headers["x-flintolabs-signature"] = "sha256=" + createHmac("sha256", process.env.LEAD_WEBHOOK_SECRET).update(body).digest("hex");
  if (process.env.LEAD_WEBHOOK_TOKEN) headers.authorization = `Bearer ${process.env.LEAD_WEBHOOK_TOKEN}`;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { method: "POST", headers, body, signal: AbortSignal.timeout(8000) });
      if (r.ok) return;
      if (r.status < 500) throw new Error(`webhook ${r.status}`); // client error: retrying will not help
    } catch (e) { if (i === 1 || (e as Error).message.startsWith("webhook 4")) throw e; }
  }
  throw new Error("webhook unavailable");
}

/** Supabase REST upsert keyed on lead_id. A booking update only carries the columns it changes, so it never clobbers the qualified lead. */
async function toSupabase(row: Record<string, unknown>) {
  const base = process.env.SUPABASE_URL!, key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const r = await fetch(`${base.replace(/\/$/, "")}/rest/v1/funnel_leads?on_conflict=lead_id`, {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: { "content-type": "application/json", apikey: key, authorization: `Bearer ${key}`, prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(row),
  });
  if (!r.ok) throw new Error(`supabase ${r.status}`);
}

export async function POST(req: Request) {
  if (!originOk(req)) return fail("Forbidden.", 403);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) return fail("Too many attempts. Please wait a minute and try again.", 429);

  let b: Record<string, any>;
  try {
    const text = await req.text();
    if (text.length > 20_000) return fail("Request too large.", 413);
    b = JSON.parse(text);
  } catch { return fail("Invalid request.", 400); }
  if (b.hp_field) return NextResponse.json({ ok: true }); // honeypot: pretend success to bots

  const cfg: FunnelConfig | null = b.funnel === "b2c" || b.funnel === "b2b" ? FUNNELS[b.funnel as "b2c" | "b2b"] : null;
  if (!cfg) return fail("Unknown funnel.", 400);
  const leadId = str(b.leadId, 64);
  if (!leadId) return fail("Missing lead id.", 400);

  const now = new Date().toISOString();
  const a = (b.attribution ?? {}) as Record<string, unknown>;
  const attribution = Object.fromEntries(ATTR_KEYS.map((k) => [k, str(a[k])]));
  const common = { schema: "flintolabs.lead.v1", leadId, funnel: cfg.id === "b2c" ? "B2C" : "B2B", offer: cfg.offer, audience: cfg.audience, submittedAt: now, attribution };

  let payload: Record<string, unknown>, row: Record<string, unknown>;

  if (b.stage === "booking") {
    const status = b.bookingStatus;
    const email = str(b.contact?.email), name = str(b.contact?.name);
    if (status !== "booked" && status !== "requested") return fail("Invalid booking status.", 422);
    // Name/email are optional now: the calendar collects them, so a booking update may carry only the lead id + status.
    if (email && validateField({ name: "email", label: "", type: "email" }, email)) return fail("Invalid contact.", 422);
    payload = { ...common, stage: "booking_update", lead: { name: name ?? null, email: email?.toLowerCase() ?? null }, booking: { status } };
    row = { lead_id: leadId, funnel: common.funnel, offer: cfg.offer, stage: "booking_update", booking_status: status, updated_at: now };
  } else {
    const v = validateAll(cfg, (b.answers ?? {}) as Answers);
    if (!v.ok) return fail("Please check your answers.", 422, { fields: v.errors });
    const c = v.clean.contact as Record<string, string>;
    const t = (k: string) => c[k]?.trim() || undefined;
    const consentText = cfg.application.questions.flatMap((q) => (q.kind === "fields" && q.consent ? [q.consent.text] : []))[0] ?? null;
    // Whatever the funnel's contact step collects: always the phone for schools; name/email/school are optional and may come from the calendar instead.
    const lead = {
      name: t("name") ?? null, email: t("email")?.toLowerCase() ?? null, phone: t("phone") ?? null,
      ...(t("institution") ? { institution: t("institution") } : {}), ...(t("website") ? { website: normalizeUrl(t("website")!) } : {}),
      ...(t("email") ? { personalEmailDomain: isFreeMail(t("email")!) } : {}),
    };
    // Labelled answers (question title + chosen option labels), ready for a CRM note.
    const answers = Object.fromEntries(cfg.application.questions.filter((q) => q.id !== "contact" && v.clean[q.id] !== undefined).map((q) => {
      const raw = v.clean[q.id] as string | string[];
      const labels = "options" in q ? (Array.isArray(raw) ? raw : [raw]).map((x) => q.options.find((o) => o.value === x)?.label ?? x) : raw;
      return [q.id, { question: q.title, value: raw, label: labels }];
    }));
    const consent = { given: true, text: consentText, at: now };
    payload = { ...common, stage: "qualified", lead, answers, consent, booking: { status: "pending" } };
    row = { lead_id: leadId, funnel: common.funnel, offer: cfg.offer, stage: "qualified", lead, answers, attribution, consent, booking_status: "pending", updated_at: now };
  }

  const sinks: { name: string; run: () => Promise<void> }[] = [];
  const hook = webhookUrl(cfg.id);
  if (hook) sinks.push({ name: "webhook", run: () => toWebhook(hook, payload) });
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) sinks.push({ name: "supabase", run: () => toSupabase(row) });

  if (!sinks.length) {
    if (process.env.NODE_ENV === "production") {
      console.error("[lead] no LEAD_WEBHOOK_URL or Supabase configured; refusing to drop a lead silently");
      return fail("We couldn’t save your details right now. Please try again shortly.", 503);
    }
    console.log("[lead:dev] no sink configured, payload:\n", JSON.stringify(payload, null, 2));
    return NextResponse.json({ ok: true, delivered: false });
  }
  const results = await Promise.allSettled(sinks.map((s) => s.run()));
  results.forEach((r, i) => { if (r.status === "rejected") console.error(`[lead] ${sinks[i].name} failed for ${leadId}:`, (r.reason as Error).message); });
  // Success if at least one configured sink stored it; the visitor is only blocked if every sink failed.
  return results.some((r) => r.status === "fulfilled")
    ? NextResponse.json({ ok: true, delivered: true })
    : fail("We couldn’t save your details right now. Please try again.", 502);
}
