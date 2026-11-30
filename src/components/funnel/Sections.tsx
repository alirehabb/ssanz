"use client";
import { FACTS, PARENT_QUOTES, STUDENT_QUOTE } from "@/config/shared";
import type { FunnelConfig } from "@/config/types";
import { Button, MaskLines, Reveal } from "../ui/primitives";
import { useApply } from "./apply-context";

/** Three short, approved facts per audience. B2B deliberately shows no pricing. */
function glance(id: FunnelConfig["id"]) {
  return id === "b2c"
    ? [
        { t: `${FACTS.price} per semester`, d: `${FACTS.priceNote}` },
        { t: FACTS.guarantee.title, d: FACTS.guarantee.terms },
        { t: "College credit through CU Denver", d: "Eligible after successful completion of Semester 2. Registration and credit fees are covered." },
      ]
    : [
        { t: "Practical and project-based", d: "Students build real products with AI, guided by industry mentors." },
        { t: "A documented body of work", d: "Decisions, reviews and iterations form a visible record of what each student did." },
        { t: "A partnership conversation first", d: "Program formats, participation and institutional pricing are shaped together, not listed." },
      ];
}

export function Proof({ cfg }: { cfg: FunnelConfig }) {
  const b2c = cfg.id === "b2c";
  const q = b2c ? PARENT_QUOTES[1] : STUDENT_QUOTE;
  return (
    <section className="bg-paper-2 py-20 sm:py-28">
      <div className="wrap grid gap-14 lg:grid-cols-12">
        <Reveal as="blockquote" className="lg:col-span-7">
          <p className="font-serif text-[clamp(1.5rem,3vw,2.4rem)] leading-snug">“{q.text}”</p>
          <footer className="mt-5 text-sm"><span className="font-semibold">{q.who}</span><span className="text-ink-3"> · {q.role}</span></footer>
        </Reveal>
        <ul className="divide-y divide-ink/10 border-y border-ink/10 lg:col-span-5">
          {glance(cfg.id).map((g, i) => (
            <Reveal as="li" key={g.t} delay={i * 0.08} className="py-4">
              <p className="font-serif text-xl leading-tight">{g.t}</p><p className="mt-1 text-[0.88rem] text-ink-2">{g.d}</p>
            </Reveal>
          ))}
        </ul>
        <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-medium text-ink-2 lg:col-span-12">{FACTS.credibility.filter((c) => b2c ? !c.startsWith("College") : true).map((c) => <li key={c}>{c}</li>)}</ul>
      </div>
    </section>
  );
}

export function FinalCta({ cfg }: { cfg: FunnelConfig }) {
  const { openApply } = useApply();
  const b2c = cfg.id === "b2c";
  return (
    <section className="bg-violet-deep py-24 text-white sm:py-32">
      <div className="wrap">
        <h2 className="display max-w-[22ch] text-[clamp(2.2rem,5.4vw,4.6rem)]"><MaskLines inView as="span" lines={b2c ? ["Every young person deserves to build something real."] : ["Let’s explore what this could look like at your school."]} /></h2>
        <Reveal delay={0.2} className="mt-9 flex flex-col items-start gap-4">
          <Button variant="light" onClick={openApply}>{cfg.hero.cta}</Button>
          <p className="text-sm text-white/65">{b2c ? FACTS.cohorts : cfg.hero.microcopy}</p>
        </Reveal>
      </div>
    </section>
  );
}
