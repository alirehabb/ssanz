"use client";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, useState } from "react";
import type { FunnelConfig } from "@/config/types";
import { MaskLines } from "../ui/primitives";

/** Compact signature component: Idea → Build → Validate → Ship → Present. The line fills as the strip scrolls through the viewport. */
export function Journey({ cfg }: { cfg: FunnelConfig }) {
  const { stages, eyebrow, title } = cfg.journey;
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [lit, setLit] = useState(reduce ? stages.length : 0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "center 45%"] });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);
  useMotionValueEvent(scrollYProgress, "change", (p) => setLit(Math.min(stages.length, Math.ceil(p * stages.length - 0.05))));

  return (
    <section ref={ref} className="bg-night py-20 text-white sm:py-28" aria-label="The journey from idea to presentation">
      <div className="wrap">
        <p className="eyebrow mb-4 flex items-center gap-3 !text-white/60"><span className="h-px w-8 bg-amber" />{eyebrow}</p>
        <h2 className="display max-w-[26ch] text-[clamp(1.9rem,4vw,3.4rem)]"><MaskLines inView as="span" lines={[title]} /></h2>

        <div className="relative mt-14 sm:mt-16">
          {/* track: horizontal on sm+, vertical on mobile */}
          <div className="absolute bottom-2 left-[5px] top-2 w-px bg-white/20 sm:inset-x-0 sm:bottom-auto sm:left-0 sm:top-[5px] sm:h-px sm:w-auto" aria-hidden>
            <motion.div className="absolute inset-0 origin-top bg-amber sm:origin-left" style={{ [reduce ? "opacity" : "scale"]: reduce ? 1 : fill } as never} />
          </div>
          <ol className="relative grid gap-8 sm:grid-cols-5 sm:gap-6">
            {stages.map((s, i) => {
              const on = i < lit;
              return (
                <li key={s.key} className="relative pl-8 sm:pl-0 sm:pt-9" aria-current={i === lit - 1 ? "step" : undefined}>
                  <motion.span className="absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full sm:top-0" animate={{ backgroundColor: on ? "#f5a623" : "rgba(255,255,255,.25)", scale: on ? 1.25 : 1 }} transition={{ duration: 0.4 }} />
                  <p className="tnum text-xs tracking-[0.16em] text-white/40">0{i + 1}</p>
                  <motion.p className="display text-[2.2rem] sm:text-[2.4rem]" animate={{ opacity: on ? 1 : 0.35 }} transition={{ duration: 0.5 }}>{s.label}</motion.p>
                  <motion.p className="mt-2 text-[0.9rem] leading-relaxed text-white/65" animate={{ opacity: on ? 1 : 0.3 }} transition={{ duration: 0.5 }}>{s.line}</motion.p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
