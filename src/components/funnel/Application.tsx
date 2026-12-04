"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Answers, FieldsQ, FunnelConfig, MultiQ, Question, SingleQ, TextQ } from "@/config/types";
import { track } from "@/lib/analytics";
import { captureAttribution, leadId, resetLead } from "@/lib/attribution";
import { validateStep, visibleQuestions } from "@/lib/validate";
import { Arrow, Button, EASE } from "../ui/primitives";
import { useApply } from "./apply-context";
import { Booking, type BookingResult } from "./Booking";

type StepId = "intro" | "booking" | (string & {});
const LETTERS = "ABCDEFGHIJKLMNOP";
const AUTO_ADVANCE_MS = 420;

const variants = {
  in: (d: number) => ({ opacity: 0, y: d * 36 }),
  mid: { opacity: 1, y: 0 },
  out: (d: number) => ({ opacity: 0, y: d * -24 }),
};

/** POST to the lead API. Retries only network errors and 5xx/429 (booking updates retry; the qualified lead surfaces the error to the visitor). */
async function post(body: object, tries = 1) {
  let last: Error & { fields?: Record<string, unknown> } = new Error("Something went wrong. Please try again.");
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch("/api/lead", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) return;
      const j = await res.json().catch(() => ({}));
      last = Object.assign(new Error(j.error ?? "Something went wrong. Please try again."), { fields: j.fields });
      if (res.status < 500 && res.status !== 429) break;
    } catch { last = new Error("We couldn’t reach the server. Check your connection and try again."); }
    if (i < tries - 1) await new Promise((r) => setTimeout(r, 700 * (i + 1)));
  }
  throw last;
}

export function Application({ cfg }: { cfg: FunnelConfig }) {
  const { open, closeApply } = useApply();
  const router = useRouter();
  const reduce = useReducedMotion();
  const { questions, intro, booking } = cfg.application;

  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState<StepId>("intro");
  const [dir, setDir] = useState(1);
  const [error, setError] = useState<string | Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [hp, setHp] = useState("");
  const busyRef = useRef(false);
  const done = useRef(new Set<string>());        // steps the visitor has completed (drives the "Next" button on return)
  const tracked = useRef(new Set<string>());     // analytics de-dupe: one event per step, even after going back
  const submittedKey = useRef<string | null>(null);
  const bookingStarted = useRef(false);
  const started = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const visible = useMemo(() => visibleQuestions(questions, answers), [questions, answers]);
  const order: StepId[] = useMemo(() => ["intro", ...visible.map((q) => q.id), "booking"], [visible]);
  const idx = Math.max(0, order.indexOf(step));
  const q: Question | undefined = questions.find((x) => x.id === step);
  const contact = (answers.contact ?? {}) as Record<string, string>;

  const lock = (v: boolean) => { busyRef.current = v; setBusy(v); };
  const focusStep = useCallback(() => requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true })), []);

  // Opening: lock page scroll, make the page behind inert (focus trap), restore focus on close.
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const behind = Array.from(document.body.children).filter((el) => el.getAttribute("role") !== "dialog" && el.tagName !== "SCRIPT") as HTMLElement[];
    behind.forEach((el) => el.setAttribute("inert", ""));
    focusStep();
    if (!started.current) { started.current = true; track("application_started", cfg.id); }
    return () => {
      document.body.style.overflow = "";
      behind.forEach((el) => el.removeAttribute("inert"));
      clearTimeout(timer.current);
      opener.current?.focus?.({ preventScroll: true });
    };
  }, [open, cfg.id, focusStep]);

  const go = useCallback((to: StepId, d: number) => {
    clearTimeout(timer.current); // a pending auto-advance must never fire after the visitor has moved
    setDir(d); setError(null); setSubmitError(null); setStep(to);
  }, []);

  const advance = useCallback(async (a: Answers = answers) => {
    if (busyRef.current) return;
    if (step === "intro") { go(visibleQuestions(questions, a)[0].id, 1); return; }
    if (!q) return;
    const err = validateStep(q, a);
    if (err) { setError(err); return; }
    const vis = visibleQuestions(questions, a);
    const ord: StepId[] = ["intro", ...vis.map((x) => x.id), "booking"];
    if (q.kind === "fields" && q.submit) {
      const vkey = JSON.stringify(vis.map((x) => [x.id, a[x.id]]));
      if (submittedKey.current !== vkey) {
        lock(true); setSubmitError(null);
        try {
          await post({ funnel: cfg.id, leadId: leadId(cfg.id), stage: "qualified", answers: a, attribution: captureAttribution(), hp_field: hp });
          submittedKey.current = vkey;
          track("application_submitted", cfg.id);
        } catch (e) {
          const err2 = e as Error & { fields?: Record<string, unknown> };
          if (err2.fields?.contact && typeof err2.fields.contact === "object") setError(err2.fields.contact as Record<string, string>); else setSubmitError(err2.message);
          lock(false); return;
        }
        lock(false);
      }
    }
    done.current.add(q.id);
    if (!tracked.current.has(q.id)) { tracked.current.add(q.id); track("qualification_step_completed", cfg.id, { step_id: q.id, step_index: ord.indexOf(q.id), step_count: ord.length - 2 }); }
    go(ord[ord.indexOf(q.id) + 1], 1);
  }, [answers, step, q, questions, go, cfg.id, hp]);
  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  const back = useCallback(() => {
    if (idx === 0 || busyRef.current) return;
    if (q && answers[q.id] !== undefined) done.current.add(q.id); // an answered step shows "Next" when revisited, even if auto-advance was interrupted
    go(order[idx - 1], -1);
  }, [idx, order, go, q, answers]);

  const setValue = (id: string, v: Answers[string], auto = false) => {
    const next = { ...answers, [id]: v };
    setAnswers(next); setError(null);
    clearTimeout(timer.current);
    if (auto) timer.current = setTimeout(() => advanceRef.current(next), reduce ? 0 : AUTO_ADVANCE_MS);
  };
  const pick = (qq: SingleQ | MultiQ, value: string) => {
    if (busyRef.current) return;
    if (qq.kind === "single") return setValue(qq.id, value, qq.autoAdvance);
    const cur = (answers[qq.id] as string[]) ?? [];
    const on = cur.includes(value);
    if (!on && qq.max && cur.length >= qq.max) { setError(`Choose up to ${qq.max}.`); return; }
    setValue(qq.id, on ? cur.filter((x) => x !== value) : [...cur, value]);
  };

  const onBooked = useCallback(async (r: BookingResult) => {
    if (bookingStarted.current) return; // Calendly event and a manual click can both arrive
    bookingStarted.current = true;
    lock(true);
    try { await post({ funnel: cfg.id, leadId: leadId(cfg.id), stage: "booking", bookingStatus: r, contact: { name: contact.name, email: contact.email }, attribution: captureAttribution() }, 3); }
    catch { /* the qualified lead is already stored; never strand the visitor on the booking screen */ }
    if (r === "booked") track("booking_completed", cfg.id, { booking_status: "booked" });
    try { sessionStorage.setItem(`flinto.name.${cfg.id}`, (contact.name ?? "").split(" ")[0]); sessionStorage.setItem(`flinto.booking.${cfg.id}`, r); } catch {}
    resetLead(cfg.id);
    closeApply("silent");
    router.replace(`${cfg.route}/confirmed`);
  }, [cfg, contact.name, contact.email, closeApply, router]);

  // Keyboard: Esc closes, ↑ goes back, Enter continues (outside inputs), letters pick options.
  // Document-level so shortcuts survive focus being lost while a step animates out.
  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (e.key === "Escape") { closeApply(); return; }
    if (e.key === "ArrowUp" && !typing) { e.preventDefault(); back(); return; }
    if (q?.kind === "text" && typing && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); advance(); return; }
    if (typing) return;
    // Enter continues, even when an option button has focus from a mouse click (it must not re-toggle that option). Other buttons keep their native Enter.
    const isOption = t.getAttribute("role") === "radio" || t.getAttribute("role") === "checkbox";
    if (e.key === "Enter" && (t.tagName !== "BUTTON" || isOption) && step !== "booking") { e.preventDefault(); advance(); return; }
    if (q && (q.kind === "single" || q.kind === "multi")) {
      const i = LETTERS.indexOf(e.key.toUpperCase());
      if (e.key.length === 1 && i >= 0 && q.options[i]) { e.preventDefault(); pick(q, q.options[i].value); }
    }
  };
  const keyRef = useRef(onKey);
  keyRef.current = onKey;
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => keyRef.current(e);
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [open]);

  const total = order.length - 1;
  const errText = typeof error === "string" ? error : null;
  const showButton = q ? q.kind !== "single" || !q.autoAdvance || done.current.has(q.id) : false;

  return (
    <AnimatePresence>
      {open && (
        <motion.div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${cfg.brandLabel} application`}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-paper outline-none"
          initial={reduce ? { opacity: 0 } : { clipPath: "inset(100% 0 0 0)" }} animate={reduce ? { opacity: 1 } : { clipPath: "inset(0% 0 0 0)" }} exit={reduce ? { opacity: 0 } : { clipPath: "inset(100% 0 0 0)" }} transition={{ duration: 0.7, ease: EASE }}>
          <div className="absolute inset-x-0 top-0 h-[3px] bg-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={idx} aria-label="Application progress">
            <motion.div className="h-full origin-left bg-violet" animate={{ scaleX: idx / total }} transition={{ duration: 0.7, ease: EASE }} />
          </div>
          <div className="flex min-h-16 shrink-0 items-center justify-between pb-2 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[calc(env(safe-area-inset-top)+0.5rem)] sm:px-8">
            <button onClick={back} disabled={idx === 0 || busy} className="group flex min-h-11 items-center gap-2 text-sm font-medium text-ink-2 transition-opacity hover:text-ink disabled:pointer-events-none disabled:opacity-0" aria-label="Back to previous question">
              <Arrow className="rotate-180 transition-transform group-hover:-translate-x-0.5" />Back
            </button>
            <span className="tnum text-xs uppercase tracking-[0.16em] text-ink-3" aria-live="polite">{step === "intro" ? "Application" : step === "booking" ? "Last step" : `${idx} of ${total - 1}`}</span>
            <button onClick={() => closeApply()} className="min-h-11 px-1 text-sm font-medium text-ink-2 hover:text-ink" aria-label="Close application">Close</button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-5 pb-[calc(env(safe-area-inset-bottom)+6rem)] pt-6 sm:px-8">
              <AnimatePresence mode="wait" custom={dir} initial={false} onExitComplete={focusStep}>
                <motion.div key={step} custom={dir} variants={variants} initial="in" animate="mid" exit="out" transition={{ duration: reduce ? 0 : 0.42, ease: EASE }}>
                  {step === "intro" && (
                    <div>
                      <h2 className="display text-[clamp(2.4rem,6vw,4.6rem)]" tabIndex={-1} data-autofocus>{intro.title}</h2>
                      <p className="mt-5 max-w-lg text-lg text-ink-2">{intro.body}</p>
                      <div className="mt-9 flex items-center gap-5"><Button onClick={() => advance()}>{intro.cta}</Button><span className="hidden text-xs text-ink-3 sm:inline">press <kbd className="rounded border border-ink/20 px-1.5 py-0.5">Enter ↵</kbd></span></div>
                    </div>
                  )}

                  {q && (
                    <div>
                      <p className="tnum mb-4 text-sm text-violet">{String(idx).padStart(2, "0")} <span aria-hidden>→</span></p>
                      <h2 className="display text-[clamp(1.9rem,4.6vw,3.3rem)] leading-[1.05]" tabIndex={-1} data-autofocus={q.kind === "single" || q.kind === "multi" ? "" : undefined}>{q.title}</h2>
                      {q.help && <p className="mt-3 max-w-xl text-[0.98rem] text-ink-2">{q.help}</p>}
                      <div className="mt-8">
                        {(q.kind === "single" || q.kind === "multi") && <Options q={q} value={answers[q.id]} onPick={(v) => pick(q, v)} />}
                        {q.kind === "text" && <TextStep q={q} value={(answers[q.id] as string) ?? ""} onChange={(v) => setValue(q.id, v)} />}
                        {q.kind === "fields" && <FieldsStep q={q} value={contact} errors={typeof error === "object" && error ? error : {}} onChange={(k, v) => setValue(q.id, { ...contact, [k]: v })} hp={hp} setHp={setHp} onEnter={() => advance()} />}
                      </div>
                      <div aria-live="assertive" className="min-h-6 pt-3 text-sm font-medium text-rust">{errText}{submitError}</div>
                      {showButton && (
                        <div className="mt-3 flex items-center gap-5">
                          <Button onClick={() => advance()} loading={busy}>{q.kind === "fields" && q.submit ? "Continue to scheduling" : q.kind === "text" && q.optional && !(answers[q.id] as string)?.trim() ? "Skip" : q.kind === "single" ? "Next" : "OK"}</Button>
                          <span className="hidden text-xs text-ink-3 sm:inline">press <kbd className="rounded border border-ink/20 px-1.5 py-0.5">Enter ↵</kbd></span>
                        </div>
                      )}
                    </div>
                  )}

                  {step === "booking" && (
                    <div>
                      <h2 className="display text-[clamp(1.9rem,4.6vw,3.3rem)] leading-[1.05]" tabIndex={-1} data-autofocus>{booking.title}</h2>
                      <p className="mb-8 mt-3 max-w-xl text-[0.98rem] text-ink-2">{booking.body}</p>
                      {busy ? <p role="status" className="animate-pulse py-16 text-ink-2">Confirming your booking…</p> : <Booking cfg={cfg} name={contact.name ?? ""} email={contact.email ?? ""} onDone={onBooked} />}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Options({ q, value, onPick }: { q: SingleQ | MultiQ; value: Answers[string] | undefined; onPick: (v: string) => void }) {
  const sel = (v: string) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <div role={q.kind === "single" ? "radiogroup" : "group"} aria-label={q.title} className="grid gap-2.5 sm:grid-cols-2">
      {q.options.map((o, i) => {
        const on = sel(o.value);
        return (
          <motion.button key={o.value} type="button" role={q.kind === "single" ? "radio" : "checkbox"} aria-checked={on} onClick={() => onPick(o.value)} whileTap={{ scale: 0.98 }}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 + i * 0.045, duration: 0.5, ease: EASE }}
            className={`group relative flex min-h-14 items-center gap-3.5 overflow-hidden rounded-[6px] border px-4 py-3 text-left text-[1.02rem] transition-colors ${on ? "border-violet bg-violet text-white" : "border-ink/15 bg-white hover:border-ink/50"}`}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-[4px] border text-[0.7rem] font-semibold transition-colors ${on ? "border-white/60 bg-white/15" : "border-ink/20 text-ink-3 group-hover:border-ink/50"}`}>{LETTERS[i]}</span>
            <span className="flex-1 leading-snug">{o.label}</span>
            <AnimatePresence>{on && (
              <motion.svg initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 24 }} width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                <path d="M3.5 9.5 7.2 13 14.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </motion.svg>)}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}

const inputCls = "w-full border-0 border-b-2 border-ink/20 bg-transparent py-3 text-[1.35rem] outline-none transition-colors placeholder:text-ink-3/60 focus:border-violet aria-[invalid=true]:border-rust";

function TextStep({ q, value, onChange }: { q: TextQ; value: string; onChange: (v: string) => void }) {
  return <input data-autofocus className={inputCls} value={value} maxLength={q.maxLength ?? 300} placeholder={q.placeholder ?? "Type your answer here…"} onChange={(e) => onChange(e.target.value)} aria-label={q.title} enterKeyHint="next" />;
}

function FieldsStep({ q, value, errors, onChange, hp, setHp, onEnter }: { q: FieldsQ; value: Record<string, string>; errors: Record<string, string>; onChange: (k: string, v: string) => void; hp: string; setHp: (v: string) => void; onEnter: () => void }) {
  return (
    <form className="grid gap-6" noValidate onSubmit={(e) => { e.preventDefault(); onEnter(); }}>
      {q.fields.map((f, i) => (
        <div key={f.name}>
          <label htmlFor={`f-${f.name}`} className="eyebrow !mb-0">{f.label}</label>
          <input id={`f-${f.name}`} data-autofocus={i === 0 ? "" : undefined} className={inputCls} type={f.type === "url" ? "text" : f.type} inputMode={f.type === "url" ? "url" : undefined} autoComplete={f.autoComplete} placeholder={f.placeholder}
            autoCapitalize={f.type === "email" || f.type === "url" ? "none" : undefined} spellCheck={f.type === "text" ? undefined : false}
            value={value[f.name] ?? ""} onChange={(e) => onChange(f.name, e.target.value)} aria-invalid={!!errors[f.name]} aria-describedby={errors[f.name] ? `e-${f.name}` : undefined} />
          {errors[f.name] && <p id={`e-${f.name}`} className="mt-1.5 text-sm font-medium text-rust">{errors[f.name]}</p>}
        </div>
      ))}
      {q.consent && (
        <div>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-ink-2">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-violet" checked={value.consent === "yes"} onChange={(e) => onChange("consent", e.target.checked ? "yes" : "")} aria-invalid={!!errors.consent} />
            <span>{q.consent.text}</span>
          </label>
          {errors.consent && <p className="mt-1.5 text-sm font-medium text-rust">{errors.consent}</p>}
        </div>
      )}
      {/* Honeypot. Deliberately not named like any real field ("website", "url"…) so browser autofill never fills it for a real visitor. */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" name="hp_field" value={hp} onChange={(e) => setHp(e.target.value)} />
      <button type="submit" className="sr-only">Submit</button>
    </form>
  );
}
