import type { FunnelId } from "@/config/types";
import type { Attribution } from "./attribution";

/** Literal env access so Next inlines the values. Unset → the booking step shows an honest fallback. */
export const calendarUrl = (f: FunnelId): string | undefined =>
  (f === "b2c" ? process.env.NEXT_PUBLIC_CALENDAR_URL_B2C : process.env.NEXT_PUBLIC_CALENDAR_URL_B2B) || process.env.NEXT_PUBLIC_CALENDAR_URL || undefined; // one shared link works for both funnels

export const isCalendly = (url: string) => { try { const h = new URL(url).hostname; return h === "calendly.com" || h.endsWith(".calendly.com"); } catch { return false; } };

/**
 * Embed URL with the visitor prefilled and campaign attribution passed through, so the booking record in the
 * scheduling tool carries the same campaign as the lead. Calendly additionally needs embed_domain/embed_type to
 * post `calendly.event_scheduled` back to this page.
 */
export function calendarSrc(base: string, who: { name: string; email: string }, a: Attribution, host: string, funnelTag?: string): string {
  try {
    const u = new URL(base);
    if (who.name) u.searchParams.set("name", who.name);
    if (who.email) u.searchParams.set("email", who.email);
    for (const k of ["utm_source", "utm_medium", "utm_term", "utm_content"] as const) if (a[k]) u.searchParams.set(k, a[k]!);
    if (!a.utm_content && funnelTag) u.searchParams.set("utm_content", funnelTag); // tells the two funnels apart when they share one calendar
    const campaign = a.utm_campaign ?? a.campaign;
    if (campaign) u.searchParams.set("utm_campaign", campaign);
    u.searchParams.set("hide_gdpr_banner", "1");
    if (isCalendly(base)) { u.searchParams.set("embed_domain", host); u.searchParams.set("embed_type", "Inline"); }
    return u.toString();
  } catch { return base; }
}
