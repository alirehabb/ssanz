"use client";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FunnelConfig } from "@/config/types";
import { track } from "@/lib/analytics";
import { EASE } from "../ui/primitives";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Poster({ variant, title, kicker }: { variant: "warm" | "institutional"; title: string; kicker: string }) {
  if (variant === "warm") {
    const stills = [
      { src: "/work/folio.jpg", cls: "left-[5%] top-[14%] w-[34%] -rotate-3", d: 0.2 },
      { src: "/work/Collegebuddy.jpg", cls: "right-[4%] top-[8%] w-[38%] rotate-2", d: 0.35 },
      { src: "/work/style-ai.jpg", cls: "right-[22%] bottom-[8%] hidden w-[30%] -rotate-1 sm:block", d: 0.5 },
    ];
    return (
      <div className="absolute inset-0 overflow-hidden bg-night">
        <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_85%_10%,rgb(124_58_237/.45),transparent_70%)]" />
        {stills.map((s) => (
          <motion.div key={s.src} className={`absolute overflow-hidden rounded-[4px] shadow-[0_24px_60px_-18px_rgb(0_0_0/.7)] ring-1 ring-white/10 ${s.cls}`}
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, delay: s.d, ease: EASE }}>
            <Image src={s.src} alt="" width={480} height={300} sizes="(max-width:1024px) 40vw, 320px" className="h-auto w-full" />
          </motion.div>
        ))}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night via-night/80 to-transparent p-4 pt-16 sm:p-8 sm:pt-24">
          <p className="eyebrow hidden !text-white/60 sm:block">{kicker}</p>
          <p className="display mt-2 max-w-[14ch] text-[clamp(1.4rem,4.2vw,3.4rem)] text-white">{title}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 overflow-hidden bg-violet-deep">
      <div className="absolute inset-0 opacity-[.18]" style={{ backgroundImage: "linear-gradient(rgb(255 255 255/.5) 1px,transparent 1px)", backgroundSize: "100% 14.28%" }} />
      <div className="absolute inset-x-[6%] top-[22%] flex items-center justify-between text-white/70">
        {["Idea", "Build", "Validate", "Ship", "Present"].map((s, i) => (
          <motion.div key={s} className="flex flex-col items-start gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.12, duration: 0.8 }}>
            <span className="h-2 w-2 rounded-full bg-amber" /><span className="text-[0.62rem] uppercase tracking-[0.18em] sm:text-xs">{s}</span>
          </motion.div>
        ))}
      </div>
      <div className="absolute inset-x-[6%] top-[calc(22%+3px)] h-px bg-white/30" />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-9">
        <p className="eyebrow hidden !text-white/60 sm:block">{kicker}</p>
        <p className="display mt-2 max-w-[16ch] text-[clamp(1.4rem,4.2vw,3.4rem)] text-white">{title}</p>
      </div>
    </div>
  );
}

export function Vsl({ cfg }: { cfg: FunnelConfig }) {
  const { src, captionsSrc, title, kicker, posterVariant } = cfg.vsl;
  const reduce = useReducedMotion();
  const vref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const started = useRef(false), done = useRef(false);
  const [mode, setMode] = useState<"poster" | "placeholder" | "playing">("poster");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0), [dur, setDur] = useState(0), [muted, setMuted] = useState(false), [cc, setCc] = useState(false);

  const start = () => { if (!src) { setMode("placeholder"); return; } setMode("playing"); };
  useEffect(() => { if (mode === "playing") vref.current?.play().catch(() => {}); }, [mode]);

  const onTime = useCallback(() => {
    const v = vref.current; if (!v) return;
    setT(v.currentTime);
    if (!done.current && v.duration && v.currentTime / v.duration >= 0.95) { done.current = true; track("vsl_completed", cfg.id, { vsl_percent: 95 }); }
  }, [cfg.id]);

  const toggle = () => { const v = vref.current; if (!v) return; v.paused ? v.play() : v.pause(); };
  const fullscreen = () => { const el = box.current; if (!el) return; document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.(); };
  useEffect(() => {
    const tr = vref.current?.textTracks[0]; if (tr) tr.mode = cc ? "showing" : "hidden";
  }, [cc, mode]);

  return (
    <motion.div ref={box} initial={reduce ? false : { opacity: 0, y: 40, clipPath: "inset(8% 6% 8% 6% round 8px)" }} animate={{ opacity: 1, y: 0, clipPath: "inset(0% 0% 0% 0% round 6px)" }}
      transition={{ duration: 1.3, delay: 0.6, ease: EASE }}
      className="relative aspect-video w-full overflow-hidden rounded-[6px] bg-night shadow-[0_40px_80px_-40px_rgb(23_15_38/.6)]" role="region" aria-label={`Video: ${title}`}>
      <AnimatePresence mode="wait" initial={false}>
        {mode === "poster" && (
          <motion.div key="poster" className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
            <Poster variant={posterVariant} title={title} kicker={kicker} />
            <button onClick={start} className="group absolute bottom-3 right-3 flex items-center gap-3 rounded-full bg-white p-1.5 text-sm font-semibold text-ink shadow-lg transition-transform hover:scale-[1.03] sm:bottom-8 sm:right-8 sm:py-2 sm:pl-2 sm:pr-5" aria-label={`Play video: ${title}`}>
              <span className="grid h-11 w-11 place-items-center rounded-full bg-violet text-white transition-transform group-hover:scale-110"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 1.5v11l9-5.5z" fill="currentColor" /></svg></span>
              <span className="hidden sm:inline">Play film</span>
            </button>
          </motion.div>
        )}
        {mode === "placeholder" && (
          <motion.div key="ph" className="absolute inset-0 grid place-items-center bg-night p-6 text-center text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <div className="max-w-md">
              <p className="mx-auto mb-4 inline-block rounded-sm border border-amber/60 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-amber">VSL placeholder</p>
              <p className="display text-3xl sm:text-4xl">The film will play here.</p>
              <p className="mt-3 text-sm text-white/65">No video has been added yet. Set <code className="rounded bg-white/10 px-1.5 py-0.5">vsl.src</code> for this funnel in <code className="rounded bg-white/10 px-1.5 py-0.5">src/config/{cfg.id}.ts</code>.</p>
              <button onClick={() => setMode("poster")} className="mt-6 text-sm font-semibold underline underline-offset-4 hover:text-amber">Back to poster</button>
            </div>
          </motion.div>
        )}
        {mode === "playing" && src && (
          <motion.div key="vid" className="absolute inset-0 bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
            <video ref={vref} src={src} playsInline preload="metadata" className="h-full w-full object-contain" onClick={toggle}
              onPlay={() => { setPlaying(true); if (!started.current) { started.current = true; track("vsl_started", cfg.id); } }} onPause={() => setPlaying(false)}
              onTimeUpdate={onTime} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onEnded={() => { if (!done.current) { done.current = true; track("vsl_completed", cfg.id, { vsl_percent: 100 }); } }}>
              {captionsSrc && <track kind="captions" src={captionsSrc} srcLang="en" label="English" default />}
            </video>
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/75 to-transparent px-4 pb-3 pt-10 text-white sm:px-6">
              <button onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/15">
                {playing ? <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1h3v12H3zM8 1h3v12H8z" fill="currentColor" /></svg> : <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.5v11l9-5.5z" fill="currentColor" /></svg>}
              </button>
              <span className="tnum w-10 text-xs">{fmt(t)}</span>
              <input type="range" className="scrub" min={0} max={dur || 0} step={0.1} value={t} aria-label="Seek" style={{ ["--p" as string]: `${dur ? (t / dur) * 100 : 0}%` }}
                onChange={(e) => { const v = vref.current; if (v) v.currentTime = Number(e.target.value); setT(Number(e.target.value)); }} />
              <span className="tnum hidden w-10 text-xs sm:block">{fmt(dur)}</span>
              {captionsSrc && <button onClick={() => setCc((c) => !c)} aria-pressed={cc} aria-label="Captions" className={`rounded px-2 py-1 text-xs font-bold ${cc ? "bg-white text-black" : "hover:bg-white/15"}`}>CC</button>}
              <button onClick={() => { const v = vref.current; if (v) { v.muted = !muted; setMuted(!muted); } }} aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} className="rounded px-2 py-1 text-xs font-semibold hover:bg-white/15">{muted ? "Unmute" : "Mute"}</button>
              <button onClick={fullscreen} aria-label="Toggle fullscreen" className="rounded px-2 py-1 text-xs font-semibold hover:bg-white/15">Full</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
