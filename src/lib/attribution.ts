"use client";
import type { FunnelId } from "@/config/types";

export interface Attribution {
  campaign?: string; utm_source?: string; utm_medium?: string; utm_campaign?: string; utm_term?: string; utm_content?: string;
  referrer?: string; landingPath: string; firstTouchAt: string;
}
const KEY = "flinto.attr";
const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

/** First-touch attribution: captured on landing, kept for the session. `cid` / `campaign` carry the SSANZ campaign identifier. */
export function captureAttribution(): Attribution {
  try { const s = sessionStorage.getItem(KEY); if (s) return JSON.parse(s); } catch {}
  const q = new URLSearchParams(location.search);
  const clip = (v: string | null) => (v ? v.slice(0, 200) : undefined);
  const a: Attribution = {
    campaign: clip(q.get("cid") ?? q.get("campaign")),
    referrer: clip(document.referrer) || undefined,
    landingPath: location.pathname,
    firstTouchAt: new Date().toISOString(),
  };
  for (const p of PARAMS) { const v = clip(q.get(p)); if (v) a[p] = v; }
  try { sessionStorage.setItem(KEY, JSON.stringify(a)); } catch {}
  return a;
}

export const leadId = (f: FunnelId) => {
  try { const k = `flinto.lead.${f}`; let id = sessionStorage.getItem(k); if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(k, id); } return id; } catch { return crypto.randomUUID(); }
};
