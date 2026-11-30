"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FunnelConfig } from "@/config/types";
import { calendarUrl } from "@/lib/calendar";
import { track } from "@/lib/analytics";
import { Button } from "../ui/primitives";

export type BookingResult = "booked" | "requested";

export function Booking({ cfg, name, email, onDone }: { cfg: FunnelConfig; name: string; email: string; onDone: (r: BookingResult) => void }) {
  const base = calendarUrl(cfg.id);
  const [loaded, setLoaded] = useState(false);
  const fired = useRef(false);
  const src = useMemo(() => {
    if (!base) return null;
    try { const u = new URL(base); u.searchParams.set("name", name); u.searchParams.set("email", email); u.searchParams.set("hide_gdpr_banner", "1"); return u.toString(); } catch { return base; }
  }, [base, name, email]);

  useEffect(() => { if (!fired.current) { fired.current = true; track("booking_initiated", cfg.id, { booking_status: "initiated" }); } }, [cfg.id]);
  useEffect(() => {
    // Calendly posts "calendly.event_scheduled" from the embedded page. Other tools: use the manual confirmation button below.
    const h = (e: MessageEvent) => { if (/calendly\.com$/.test(new URL(e.origin).hostname) && e.data?.event === "calendly.event_scheduled") onDone("booked"); };
    window.addEventListener("message", h);
    return () => window.removeEventListener("message", h);
  }, [onDone]);

  if (!src) {
    const dev = process.env.NODE_ENV !== "production";
    return (
      <div className="border border-dashed border-ink/25 p-6 sm:p-8">
        {dev && <p className="mb-3 inline-block rounded-sm border border-amber px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-rust">Booking placeholder (dev only)</p>}
        <p className="font-serif text-2xl">{dev ? "No calendar configured." : "Thank you. We’ll be in touch."}</p>
        <p className="mt-2 max-w-md text-sm text-ink-2">
          {dev ? <>Set <code className="rounded bg-wash px-1">NEXT_PUBLIC_CALENDAR_URL_{cfg.application.calendarUrlEnv}</code> to embed the scheduling page here.</> : "Our team will email you within one business day to find a time that works."}
        </p>
        <div className="mt-6"><Button onClick={() => onDone("requested")}>{dev ? "Continue without booking" : "Finish"}</Button></div>
      </div>
    );
  }
  return (
    <div>
      <div className="relative min-h-[640px] overflow-hidden rounded-[4px] border border-line bg-white">
        {!loaded && <div className="absolute inset-0 grid place-items-center text-sm text-ink-3" role="status"><span className="animate-pulse">Loading calendar…</span></div>}
        <iframe title="Schedule a call" src={src} onLoad={() => setLoaded(true)} className="h-[640px] w-full" loading="eager" />
      </div>
      <p className="mt-4 text-sm text-ink-2">
        Already picked a time?{" "}<button className="font-semibold underline underline-offset-4 hover:text-violet" onClick={() => onDone("booked")}>I’ve booked my time</button>
      </p>
    </div>
  );
}
