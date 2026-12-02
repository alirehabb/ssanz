"use client";
import type { FunnelId } from "@/config/types";
import { captureAttribution } from "./attribution";

export type EventName =
  | "funnel_visit" | "cta_click" | "vsl_started" | "vsl_progress" | "vsl_completed" | "application_started" | "qualification_step_completed"
  | "application_submitted" | "booking_initiated" | "booking_completed";

/** Only these keys ever leave the browser in analytics events. Lead details and free-text answers are never included. */
const ALLOWED = new Set(["funnel", "step_id", "step_index", "step_count", "booking_status", "vsl_percent", "location", "campaign", "utm_source", "utm_medium", "utm_campaign"]);

declare global { interface Window { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void } }

export function track(event: EventName, funnel: FunnelId, props: Record<string, string | number | undefined> = {}) {
  if (typeof window === "undefined") return;
  const a = captureAttribution();
  const raw = { funnel, campaign: a.campaign, utm_source: a.utm_source, utm_medium: a.utm_medium, utm_campaign: a.utm_campaign, ...props };
  const clean = Object.fromEntries(Object.entries(raw).filter(([k, v]) => ALLOWED.has(k) && v !== undefined));
  (window.dataLayer ??= []).push({ event: `flinto_${event}`, ...clean });  // Google Tag Manager
  window.gtag?.("event", `flinto_${event}`, clean);                         // GA4 (when NEXT_PUBLIC_GA4_ID is set)
  window.dispatchEvent(new CustomEvent("flinto:event", { detail: { event, ...clean } })); // hook for any other analytics tool
  if (process.env.NODE_ENV !== "production") console.debug("[analytics]", event, clean);
}
