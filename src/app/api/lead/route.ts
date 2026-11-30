import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { FUNNELS } from "@/config";
import { isFreeMail, normalizeUrl, validateAll } from "@/lib/validate";
import type { Answers } from "@/config/types";

export const runtime = "nodejs";

// shortcut: in-memory limiter is per-instance; swap for Redis/Upstash/Vercel KV if you run many instances.
const hits = new Map<string, number[]>();
const limited = (ip: string) => {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now); hits.set(ip, recent);
  return recent.length > 12;
};

const BOOKING = new Set(["pending", "initiated", "booked", "requested"]);
const str = (v: unknown, n = 200) => (typeof v === "string" ? v.slice(0, n) : undefined);

function webhookFor(f: "b2c" | "b2b") {
  return (f === "b2c" ? process.env.LEAD_WEBHOOK_URL_B2C : process.env.LEAD_WEBHOOK_URL_B2B) || process.env.LEAD_WEBHOOK_URL;
}

async function deliver(url: string, body: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const secret = process.env.LEAD_WEBHOOK_SECRET;
  if (secret) headers["x-flintolabs-signature"] = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  if (process.env.LEAD_WEBHOOK_TOKEN) headers.authorization = `Bearer ${process.env.LEAD_WEBHOOK_TOKEN}`;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { method: "POST", headers, body, signal: AbortSignal.timeout(8000) });
      if (r.ok) return true;
      if (r.status < 500) return false; // client error: retrying will not help
    } catch {}
  }
  return false;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  let b: Record<string, any>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (b.website_hp) return NextResponse.json({ ok: true }); // honeypot: pretend success to bots

  const cfg = b.funnel === "b2c" || b.funnel === "b2b" ? FUNNELS[b.funnel as "b2c" | "b2b"] : null;
  if (!cfg) return NextResponse.json({ error: "Unknown funnel." }, { status: 400 });
  const v = validateAll(cfg, (b.answers ?? {}) as Answers);
  if (!v.ok) return NextResponse.json({ error: "Please check your answers.", fields: v.errors }, { status: 422 });
  if (!str(b.leadId, 64)) return NextResponse.json({ error: "Missing lead id." }, { status: 400 });

  const contact = v.clean.contact as Record<string, string>;
  const a = (b.attribution ?? {}) as Record<string, unknown>;
  const consentText = cfg.application.questions.flatMap((q) => (q.kind === "fields" && q.consent ? [q.consent.text] : []))[0] ?? null;
  const payload = {
    schema: "flintolabs.lead.v1",
    leadId: str(b.leadId, 64),
    funnel: cfg.id === "b2c" ? "B2C" : "B2B",
    audience: cfg.audience,
    stage: b.stage === "booking" ? "booking_update" : "qualified",
    submittedAt: new Date().toISOString(),
    lead: {
      name: contact.name.trim(), email: contact.email.trim().toLowerCase(), phone: contact.phone?.trim() || null,
      ...(cfg.id === "b2b" ? { institution: contact.institution.trim(), website: normalizeUrl(contact.website), personalEmailDomain: isFreeMail(contact.email) } : {}),
    },
    // Labelled answers: question title + chosen option labels, ready for a CRM note.
    answers: Object.fromEntries(cfg.application.questions.filter((q) => q.id !== "contact" && v.clean[q.id] !== undefined).map((q) => {
      const raw = v.clean[q.id] as string | string[];
      const labels = "options" in q ? (Array.isArray(raw) ? raw : [raw]).map((x) => q.options.find((o) => o.value === x)?.label ?? x) : raw;
      return [q.id, { question: q.title, value: raw, label: labels }];
    })),
    consent: { given: true, text: consentText, at: new Date().toISOString() },
    attribution: Object.fromEntries(["campaign", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "referrer", "landingPath", "firstTouchAt"].map((k) => [k, str(a[k])])),
    booking: { status: BOOKING.has(b.bookingStatus) ? b.bookingStatus : "pending" },
  };

  const url = webhookFor(cfg.id);
  if (!url) {
    if (process.env.NODE_ENV === "production") {
      console.error("[lead] LEAD_WEBHOOK_URL not configured; refusing to drop a lead silently");
      return NextResponse.json({ error: "We couldn’t save your details right now. Please try again shortly." }, { status: 503 });
    }
    console.log("[lead:dev] no webhook configured, payload:\n", JSON.stringify(payload, null, 2));
    return NextResponse.json({ ok: true, delivered: false });
  }
  const ok = await deliver(url, JSON.stringify(payload));
  return ok ? NextResponse.json({ ok: true, delivered: true }) : NextResponse.json({ error: "We couldn’t save your details right now. Please try again." }, { status: 502 });
}
