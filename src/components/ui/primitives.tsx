"use client";
import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";
import type { ReactNode } from "react";

export const EASE = [0.16, 1, 0.3, 1] as const;

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M2 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Fade + rise when scrolled into view. */
export function Reveal({ children, delay = 0, y = 22, className, as = "div" }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: "div" | "p" | "li" | "blockquote" }) {
  const reduce = useReducedMotion();
  const M = motion[as] as typeof motion.div;
  return (
    <M className={className} initial={reduce ? false : { opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -12% 0px" }} transition={{ duration: 0.9, delay, ease: EASE }}>
      {children}
    </M>
  );
}

/** Typographic reveal: each line slides up from behind a mask, staggered.
 *  Above the fold (`inView` false) it is pure CSS, so it plays before hydration; below the fold it triggers on scroll. */
export function MaskLines({ lines, className = "", delay = 0, stagger = 0.09, inView = false, as: Tag = "span" }: { lines: ReactNode[]; className?: string; delay?: number; stagger?: number; inView?: boolean; as?: "span" | "h1" | "h2" }) {
  const reduce = useReducedMotion();
  const M = motion[Tag] as typeof motion.span;
  if (!inView) {
    return (
      <span className={`block ${className}`}>
        {lines.map((l, i) => (
          <span key={i} className="mask"><span className="mask-in" style={{ ["--i" as string]: i, ["--d" as string]: `${delay}s` }}>{l}</span></span>
        ))}
      </span>
    );
  }
  return (
    <M className={`block ${className}`} initial="h" whileInView="s" viewport={{ once: true, margin: "0px 0px -10% 0px" }}>
      {lines.map((l, i) => (
        <span key={i} className="mask">
          <motion.span className="block" variants={{ h: { y: reduce ? 0 : "108%" }, s: { y: 0 } }} transition={{ duration: 1.05, ease: EASE, delay: delay + i * stagger }}>
            {l}
          </motion.span>
        </span>
      ))}
    </M>
  );
}

/** Clip-path wipe + slow scale settle for images. */
export function ImageReveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={`overflow-hidden ${className}`} initial={reduce ? false : { clipPath: "inset(0 0 100% 0)" }} whileInView={{ clipPath: "inset(0 0 0% 0)" }} viewport={{ once: true, margin: "0px 0px -8% 0px" }} transition={{ duration: 1.1, ease: EASE, delay }}>
      <motion.div className="h-full w-full" initial={reduce ? false : { scale: 1.12 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, ease: EASE, delay }}>
        {children}
      </motion.div>
    </motion.div>
  );
}

type BtnProps = Omit<HTMLMotionProps<"button">, "children"> & { children: ReactNode; variant?: "solid" | "ghost" | "light"; loading?: boolean };
export function Button({ children, variant = "solid", loading, className = "", disabled, ...rest }: BtnProps) {
  const base = "group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full px-6 py-3.5 text-[0.95rem] font-semibold tracking-tight transition-colors disabled:cursor-not-allowed disabled:opacity-60 min-h-12";
  const tone = variant === "solid" ? "bg-ink text-white hover:bg-violet" : variant === "light" ? "bg-white text-ink hover:bg-wash" : "border border-ink/20 text-ink hover:border-ink";
  return (
    <motion.button whileTap={{ scale: 0.97 }} disabled={disabled || loading} className={`${base} ${tone} ${className}`} {...rest}>
      <span className="relative">{loading ? "One moment…" : children}</span>
      {!loading && <Arrow className="relative transition-transform duration-300 group-hover:translate-x-1" />}
    </motion.button>
  );
}

/** Hand-drawn underline that draws itself. */
export function Scribble({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <svg className={className} viewBox="0 0 300 18" preserveAspectRatio="none" fill="none" aria-hidden>
      <motion.path d="M3 11c40-8 82-9 130-5 44 4 98 3 164-3" stroke="var(--color-amber)" strokeWidth="5" strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: 1.1, ease: EASE }} />
    </svg>
  );
}
