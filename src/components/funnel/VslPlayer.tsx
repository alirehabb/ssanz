"use client";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { FunnelId } from "@/config/types";
import { track } from "@/lib/analytics";
import { Arrow, EASE } from "../ui/primitives";

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
const MILESTONES = [25, 50, 75] as const;

// Minimal typing for the parts of the YouTube IFrame API we use.
interface YTPlayer { getCurrentTime(): number; getDuration(): number; seekTo(s: number, allowSeekAhead: boolean): void; playVideo(): void }
interface YTApi { Player: new (el: HTMLIFrameElement, o: { events: { onStateChange: (e: { data: number }) => void; onError: (e: { data: number }) => void } }) => YTPlayer }
declare global { interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void } }
// YouTube IFrame API error codes: https://developers.google.com/youtube/iframe_api_reference#onError
const ytReason = (c: number) =>
  c === 101 || c === 150 ? `YouTube error ${c}: the video owner has turned off embedding.`
  : c === 100 ? "YouTube error 100: the video is private or has been removed."
  : c === 2 ? "YouTube error 2: invalid video settings."
  : c === 5 ? "YouTube error 5: the player hit an HTML5 error."
  : "YouTube couldn’t play this video here.";
let ytApi: Promise<YTApi> | null = null;
const loadYT = () => (ytApi ??= new Promise<YTApi>((resolve, reject) => {
  if (window.YT?.Player) return resolve(window.YT);
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT!); };
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  s.onerror = () => { ytApi = null; reject(new Error("YouTube API blocked")); };
  document.head.appendChild(s);
}));

export interface VslPlayerProps {
  funnel: FunnelId;
  title: string;
  kicker: string;
  /** Poster artwork shown until play. Replaced by `posterImage` when one is supplied. */
  art: ReactNode;
  posterImage?: string;
  src?: string;
  webm?: string;
  /** YouTube video id. Used only when no direct file is supplied; embeds youtube-nocookie.com after the visitor clicks Play. */
  youtube?: string;
  captionsSrc?: string;
  ctaLabel: string;
  onCta: () => void;
}

/** Shared player for the two funnel VSLs. Plays a supplied file; with no file it shows a clearly labelled placeholder. */
export function VslPlayer({ funnel, title, kicker, art, posterImage, src, webm, youtube, captionsSrc, ctaLabel, onCta }: VslPlayerProps) {
  const vref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const fired = useRef(new Set<number>());
  const [mode, setMode] = useState<"poster" | "placeholder" | "playing">("poster");
  const [playing, setPlaying] = useState(false), [buffering, setBuffering] = useState(false), [ended, setEnded] = useState(false), [failed, setFailed] = useState(false);
  const [t, setT] = useState(0), [dur, setDur] = useState(0), [muted, setMuted] = useState(false), [cc, setCc] = useState(false);
  const usesYoutube = Boolean(youtube) && !src && !webm;
  const hasVideo = Boolean(src || webm || youtube);
  const [ytEl, setYtEl] = useState<HTMLIFrameElement | null>(null); // state, not a ref: the iframe mounts after the poster's exit animation, and the effect must re-run then
  const ytPlayer = useRef<YTPlayer | null>(null);
  const [ytError, setYtError] = useState<number | null>(null); // YouTube error code; shown so the video owner can see what to fix

  // YouTube: attach the IFrame API to the embed so the same analytics events fire as for a file. If the API is blocked the embed still plays.
  useEffect(() => {
    if (!usesYoutube || mode !== "playing" || !ytEl) return;
    let poll: ReturnType<typeof setInterval> | undefined, dead = false;
    const milestones = () => {
      const p = ytPlayer.current, d = p?.getDuration();
      if (!p || !d) return;
      const pct = (p.getCurrentTime() / d) * 100;
      for (const m of MILESTONES) if (pct >= m && !fired.current.has(m)) { fired.current.add(m); track("vsl_progress", funnel, { vsl_percent: m }); }
      if (pct >= 95 && !fired.current.has(95)) { fired.current.add(95); track("vsl_completed", funnel, { vsl_percent: 95 }); }
    };
    loadYT().then((YT) => {
      if (dead) return;
      ytPlayer.current = new YT.Player(ytEl, { events: {
        onStateChange: (e) => {
          clearInterval(poll);
          if (e.data === 1) { setEnded(false); if (!fired.current.has(0)) { fired.current.add(0); track("vsl_started", funnel); } poll = setInterval(milestones, 500); }
          else if (e.data === 0) { setEnded(true); if (!fired.current.has(95)) { fired.current.add(95); track("vsl_completed", funnel, { vsl_percent: 100 }); } }
        },
        onError: (e) => { setYtError(e?.data ?? 0); console.warn("[vsl] YouTube player error", e?.data); },
      } });
    }).catch(() => {});
    return () => { dead = true; clearInterval(poll); ytPlayer.current = null; };
  }, [usesYoutube, mode, funnel, ytEl]);

  const start = () => { if (!hasVideo) { setMode("placeholder"); return; } setFailed(false); setEnded(false); setMode("playing"); };
  useEffect(() => { if (mode === "playing") vref.current?.play().catch(() => setPlaying(false)); }, [mode]);

  const onTime = useCallback(() => {
    const v = vref.current; if (!v || !v.duration) return;
    setT(v.currentTime);
    const pct = (v.currentTime / v.duration) * 100;
    for (const m of MILESTONES) if (pct >= m && !fired.current.has(m)) { fired.current.add(m); track("vsl_progress", funnel, { vsl_percent: m }); }
    if (pct >= 95 && !fired.current.has(95)) { fired.current.add(95); track("vsl_completed", funnel, { vsl_percent: 95 }); }
  }, [funnel]);

  const toggle = () => { const v = vref.current; if (v) v.paused ? v.play().catch(() => {}) : v.pause(); };
  const seek = (to: number) => { const v = vref.current; if (!v) return; v.currentTime = Math.max(0, Math.min(v.duration || 0, to)); setT(v.currentTime); };
  const fullscreen = () => {
    const el = box.current, v = vref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.());
    else v?.webkitEnterFullscreen?.(); // iOS Safari only fullscreens the <video> element itself
  };
  const mute = () => { const v = vref.current; if (v) { v.muted = !v.muted; setMuted(v.muted); } };
  useEffect(() => { const tr = vref.current?.textTracks[0]; if (tr) tr.mode = cc ? "showing" : "hidden"; }, [cc, mode]);

  const onKey = (e: React.KeyboardEvent) => {
    if (mode !== "playing" || usesYoutube || (e.target as HTMLElement).tagName === "INPUT") return;
    const k = e.key.toLowerCase();
    if (k === " " || k === "k") { e.preventDefault(); toggle(); }
    else if (k === "m") mute();
    else if (k === "f") fullscreen();
    else if (e.key === "ArrowRight") { e.preventDefault(); seek(t + 5); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); seek(t - 5); }
  };

  return (
    <div ref={box} onKeyDown={onKey} role="region" aria-label={`Video: ${title}`}
      className="fx-rise relative aspect-video w-full max-w-full overflow-hidden rounded-[6px] bg-night shadow-[0_40px_80px_-40px_rgb(23_15_38/0.6)]" style={{ ["--d" as string]: "0.5s" }}>
      <AnimatePresence mode="wait" initial={false}>
        {mode === "poster" && (
          <motion.div key="poster" className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            {posterImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={posterImage} alt="" width={1920} height={1080} fetchPriority="high" className="h-full w-full object-cover" />
            ) : (
              <>
                {art}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night via-night/80 to-transparent p-4 pt-16 sm:p-8 sm:pt-24">
                  <p className="eyebrow hidden !text-white/60 sm:block">{kicker}</p>
                  <p className="display mt-2 max-w-[14ch] text-[clamp(1.4rem,4.2vw,3.2rem)] text-white">{title}</p>
                </div>
              </>
            )}
            <button onClick={start} aria-label={`Play video: ${title}`}
              className="group absolute bottom-3 right-3 flex items-center gap-3 rounded-full bg-white p-1.5 text-sm font-semibold text-ink shadow-lg transition-transform hover:scale-[1.03] sm:bottom-8 sm:right-8 sm:py-2 sm:pl-2 sm:pr-5">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-violet text-white transition-transform group-hover:scale-110"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 1.5v11l9-5.5z" fill="currentColor" /></svg></span>
              <span className="hidden sm:inline">Play film</span>
            </button>
          </motion.div>
        )}

        {mode === "placeholder" && (
          <motion.div key="ph" className="absolute inset-0 grid place-items-center bg-night p-6 text-center text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
            <div className="max-w-md">
              <p className="mx-auto mb-4 inline-block rounded-sm border border-amber/60 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-amber">VSL placeholder</p>
              <p className="display text-3xl sm:text-4xl">The film will play here.</p>
              <p className="mt-3 text-sm text-white/65">No video has been added yet. Set <code className="rounded bg-white/10 px-1.5 py-0.5">NEXT_PUBLIC_VSL_URL_{funnel === "b2c" ? "B2C" : "B2B"}</code> (or <code className="rounded bg-white/10 px-1.5 py-0.5">vsl.src</code> in <code className="rounded bg-white/10 px-1.5 py-0.5">src/config/{funnel}.ts</code>).</p>
              <button onClick={() => setMode("poster")} className="mt-6 text-sm font-semibold underline underline-offset-4 hover:text-amber">Back to poster</button>
            </div>
          </motion.div>
        )}

        {mode === "playing" && hasVideo && !usesYoutube && (
          <motion.div key="vid" className="absolute inset-0 bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45 }}>
            <video ref={vref} playsInline preload="metadata" poster={posterImage} className="h-full w-full object-contain" onClick={toggle}
              onPlay={() => { setPlaying(true); setEnded(false); if (!fired.current.has(0)) { fired.current.add(0); track("vsl_started", funnel); } }}
              onPause={() => setPlaying(false)} onWaiting={() => setBuffering(true)} onPlaying={() => setBuffering(false)} onCanPlay={() => setBuffering(false)}
              onTimeUpdate={onTime} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
              onError={() => setFailed(true)}
              onEnded={() => { setEnded(true); setPlaying(false); if (!fired.current.has(95)) { fired.current.add(95); track("vsl_completed", funnel, { vsl_percent: 100 }); } }}>
              {webm && <source src={webm} type="video/webm" />}
              {src && <source src={src} type={src.endsWith(".webm") ? "video/webm" : "video/mp4"} />}
              {captionsSrc && <track kind="captions" src={captionsSrc} srcLang="en" label="English" />}
            </video>

            {buffering && !failed && !ended && <div role="status" aria-label="Loading video" className="pointer-events-none absolute inset-0 grid place-items-center"><span className="h-10 w-10 animate-spin rounded-full border-2 border-white/30 border-t-white" /></div>}

            {(failed || ended) && (
              <div className="absolute inset-0 grid place-items-center bg-night/85 p-6 text-center text-white">
                <div className="max-w-md">
                  <p className="display text-3xl sm:text-4xl">{failed ? "The video couldn’t load." : "Ready to take the next step?"}</p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button onClick={onCta} className="group inline-flex min-h-12 items-center gap-2.5 rounded-full bg-white px-6 py-3 text-[0.95rem] font-semibold text-ink hover:bg-wash">{ctaLabel}<Arrow className="transition-transform group-hover:translate-x-1" /></button>
                    <button onClick={() => { setFailed(false); setEnded(false); const v = vref.current; if (v) { v.load(); v.currentTime = 0; v.play().catch(() => {}); } }} className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold hover:border-white">{failed ? "Try again" : "Watch again"}</button>
                  </div>
                </div>
              </div>
            )}

            <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/75 to-transparent px-3 pb-2 pt-10 text-white sm:gap-3 sm:px-6 sm:pb-3">
              <button onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/15">
                {playing ? <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 1h3v12H3zM8 1h3v12H8z" fill="currentColor" /></svg> : <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 1.5v11l9-5.5z" fill="currentColor" /></svg>}
              </button>
              <span className="tnum w-10 shrink-0 text-xs">{fmt(t)}</span>
              <input type="range" className="scrub" min={0} max={dur || 0} step={0.1} value={t} aria-label="Seek" aria-valuetext={`${fmt(t)} of ${fmt(dur)}`} style={{ ["--p" as string]: `${dur ? (t / dur) * 100 : 0}%` }} onChange={(e) => seek(Number(e.target.value))} />
              <span className="tnum hidden w-10 shrink-0 text-xs sm:block">{fmt(dur)}</span>
              {captionsSrc && <button onClick={() => setCc((c) => !c)} aria-pressed={cc} aria-label="Captions" className={`h-11 shrink-0 rounded px-2.5 text-xs font-bold ${cc ? "bg-white text-black" : "hover:bg-white/15"}`}>CC</button>}
              <button onClick={mute} aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} className="h-11 shrink-0 rounded px-2.5 text-xs font-semibold hover:bg-white/15">{muted ? "Unmute" : "Mute"}</button>
              <button onClick={fullscreen} aria-label="Toggle fullscreen" className="h-11 shrink-0 rounded px-2.5 text-xs font-semibold hover:bg-white/15">Full</button>
            </div>
          </motion.div>
        )}

        {mode === "playing" && usesYoutube && (
          <motion.div key="yt" className="absolute inset-0 bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45 }}>
            <iframe ref={setYtEl} title={title} className="absolute inset-0 h-full w-full" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              src={`https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`} />
            {(ytError !== null || ended) && (
              <div className="absolute inset-0 grid place-items-center bg-night/90 p-6 text-center text-white">
                <div className="max-w-md">
                  <p className="display text-3xl sm:text-4xl">{ytError !== null ? "The video couldn’t load." : "Ready to take the next step?"}</p>
                  {ytError !== null && <p className="mt-2 text-xs text-white/50">{ytReason(ytError)}</p>}
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button onClick={onCta} className="group inline-flex min-h-12 items-center gap-2.5 rounded-full bg-white px-6 py-3 text-[0.95rem] font-semibold text-ink hover:bg-wash">{ctaLabel}<Arrow className="transition-transform group-hover:translate-x-1" /></button>
                    {ytError !== null
                      ? <a href={`https://youtu.be/${youtube}`} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold hover:border-white">Watch on YouTube</a>
                      : <button onClick={() => { setEnded(false); ytPlayer.current?.seekTo(0, true); ytPlayer.current?.playVideo(); }} className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold hover:border-white">Watch again</button>}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
