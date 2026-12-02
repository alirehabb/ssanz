"use client";
import type { FunnelConfig } from "@/config/types";
import { Button, MaskLines, Scribble } from "../ui/primitives";
import { useApply } from "./apply-context";
import { ParentsVsl } from "./ParentsVsl";
import { SchoolsVsl } from "./SchoolsVsl";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

export function Hero({ cfg }: { cfg: FunnelConfig }) {
  const { openApply } = useApply();
  const h = cfg.hero;
  // Question count comes from the application itself, so the microcopy can never drift from the real flow.
  const n = cfg.application.questions.filter((q) => !q.showIf).length;
  const lines = h.headline.map((l, i) =>
    i === h.headline.length - 1 ? (
      <span key={i}>{l}{" "}<span className="relative inline-block italic text-violet">{h.emphasis}<Scribble className="absolute -bottom-[0.06em] left-0 h-[0.16em] w-full" /></span></span>
    ) : l,
  );
  if (h.tail) lines.push(h.tail);

  return (
    <section className="relative pb-20 pt-24 sm:pt-28">
      <div className="wrap">
        <p className="eyebrow fx-fade mb-6" style={{ ["--d" as string]: "0.05s" }}>{h.eyebrow}</p>
        <h1 className="display max-w-[22ch] text-[clamp(2.6rem,5.6vw,5.2rem)]">
          <MaskLines lines={lines} delay={0.1} />
        </h1>
        <div className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4 lg:pt-2">
            <p className="fx-fade text-[1.08rem] leading-relaxed text-ink-2" style={{ ["--d" as string]: "0.6s" }}>{h.supporting}</p>
            <div className="fx-fade mt-8 flex flex-col items-start gap-4" style={{ ["--d" as string]: "0.75s" }}>
              <Button onClick={() => openApply("hero")} className="w-full sm:w-auto">{h.cta}</Button>
              <p className="text-[0.8rem] text-ink-3"><span className="capitalize">{WORDS[n] ?? n}</span> short questions · {h.microcopy}</p>
            </div>
          </div>
          <div className="lg:col-span-8">{cfg.id === "b2c" ? <ParentsVsl /> : <SchoolsVsl />}</div>
        </div>
      </div>
    </section>
  );
}
