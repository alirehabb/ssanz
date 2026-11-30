"use client";
import { motion, useReducedMotion } from "motion/react";
import type { FunnelConfig } from "@/config/types";
import { Button, EASE, MaskLines, Scribble } from "../ui/primitives";
import { useApply } from "./apply-context";
import { Vsl } from "./Vsl";

export function Hero({ cfg }: { cfg: FunnelConfig }) {
  const { openApply } = useApply();
  const reduce = useReducedMotion();
  const h = cfg.hero;
  const lines = h.headline.map((l, i) =>
    i === h.headline.length - 1 ? (
      <span key={i}>{l}{" "}<span className="relative inline-block italic text-violet">{h.emphasis}<Scribble className="absolute -bottom-[0.06em] left-0 h-[0.16em] w-full" /></span></span>
    ) : l,
  );
  if (h.tail) lines.push(h.tail);
  const fade = (d: number) => ({ initial: reduce ? false : { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay: d, ease: EASE } } as const);

  return (
    <section className="relative pb-20 pt-24 sm:pt-28">
      <div className="wrap">
        <motion.p className="eyebrow mb-6 flex items-center gap-3" {...fade(0.05)}>
          <span className="h-px w-8 bg-violet" />{h.eyebrow}
        </motion.p>
        <h1 className="display max-w-[22ch] text-[clamp(2.6rem,5.6vw,5.2rem)]">
          <MaskLines lines={lines} delay={0.15} stagger={0.12} />
        </h1>

        <div className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4 lg:pt-2">
            <motion.p className="text-[1.08rem] leading-relaxed text-ink-2" {...fade(0.9)}>{h.supporting}</motion.p>
            <motion.div className="mt-8 flex flex-col items-start gap-4" {...fade(1.05)}>
              <Button onClick={openApply} className="w-full sm:w-auto">{h.cta}</Button>
              <p className="text-[0.8rem] text-ink-3">{h.microcopy}</p>
            </motion.div>
          </div>
          <div className="lg:col-span-8">
            <Vsl cfg={cfg} />
          </div>
        </div>
      </div>
    </section>
  );
}
