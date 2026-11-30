import type { FunnelId } from "@/config/types";
/** Literal env access so Next inlines the values. Unset → the booking step shows an honest fallback. */
export const calendarUrl = (f: FunnelId): string | undefined =>
  (f === "b2c" ? process.env.NEXT_PUBLIC_CALENDAR_URL_B2C : process.env.NEXT_PUBLIC_CALENDAR_URL_B2B) || undefined;
