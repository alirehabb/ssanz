"use client";
import type { FunnelId } from "@/config/types";

export interface Attribution {
  campaign?: string; utm_source?: string; utm_medium?: string; utm_campaign?: string; utm_term?: string; utm_content?: string;
  gclid?: string; fbclid?: string;
  referrer?: string; landingPath: string; firstTouchAt: string;
}
const KEY = "flinto.attr";
const TTL_MS = 30 * 24 * 3600 * 1000;
const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"] as const;

/**
 * Attribution for the visit. A landing URL that carries campaign params (`cid`/`campaign`, `utm_*`, click ids) starts a new touch;
 * otherwise the stored touch is reused for 30 days, so a prospect who clicks an outbound email, leaves, and returns directly is still attributed.
 * `cid` (or `campaign`) is the SSANZ campaign identifier.
 */
export function captureAttribution(): Attribution {
  const q = new URLSearchParams(location.search);
  const clip = (v: string | null) => (v ? v.slice(0, 200) : undefined);
  const campaign = clip(q.get("cid") ?? q.get("campaign"));
  const fresh = Boolean(campaign) || PARAMS.some((p) => q.get(p));
  if (!fresh) {
    try {
      const a = JSON.parse(localStorage.getItem(KEY) ?? "null") as Attribution | null;
      if (a && Date.now() - Date.parse(a.firstTouchAt) < TTL_MS) return a;
    } catch {}
  }
  const a: Attribution = { campaign, referrer: clip(document.referrer) || undefined, landingPath: location.pathname, firstTouchAt: new Date().toISOString() };
  for (const p of PARAMS) { const v = clip(q.get(p)); if (v) a[p] = v; }
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {}
  return a;
}

const idKey = (f: FunnelId) => `flinto.lead.${f}`;
/** Stable per-application id, shared by the qualified lead and the booking update. */
export const leadId = (f: FunnelId) => {
  try { let id = sessionStorage.getItem(idKey(f)); if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(idKey(f), id); } return id; } catch { return crypto.randomUUID(); }
};
/** Call once an application is finished so the next one in the same tab is a new lead. */
export const resetLead = (f: FunnelId) => { try { sessionStorage.removeItem(idKey(f)); } catch {} };
