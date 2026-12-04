import type { FunnelId } from "@/config/types";
import type { Attribution } from "./attribution";

/**
 * Google's shareable booking link (calendar.google.com/appointments/schedules/<id>) sends x-frame-options: SAMEORIGIN, so it cannot be embedded.
 * The embeddable form is /calendar/appointments/schedules/<id>?gv=true; convert so either link can be pasted into the env var.
 */
export function normalizeCalendarUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname === "calendar.google.com" && /\/appointments\/schedules\//.test(u.pathname)) {
      u.pathname = u.pathname.replace(/^\/(?:calendar\/)?(?:u\/\d+\/)?appointments\//, "/calendar/appointments/");
      u.searchParams.set("gv", "true");
    }
    return u.toString();
  } catch { return url; }
}

/** Literal env access so Next inlines the values. Unset → the booking step shows an honest fallback. */
export const calendarUrl = (f: FunnelId): string | undefined => {
  const raw = (f === "b2c" ? process.env.NEXT_PUBLIC_CALENDAR_URL_B2C : process.env.NEXT_PUBLIC_CALENDAR_URL_B2B) || process.env.NEXT_PUBLIC_CALENDAR_URL; // one shared link works for both funnels
  return raw ? normalizeCalendarUrl(raw) : undefined;
};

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
