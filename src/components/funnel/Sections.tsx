"use client";
import { FACTS, PARENT_QUOTES } from "@/config/shared";
import type { FunnelConfig } from "@/config/types";
import { Button, MaskLines, Reveal } from "../ui/primitives";
import { useApply } from "./apply-context";

/** Three short, approved facts per audience. The school funnel deliberately shows no pricing. */
function glance(id: FunnelConfig["id"]) {
  return id === "b2c"
    ? [
        { t: `${FACTS.price} per semester`, d: FACTS.priceNote },
        { t: FACTS.guarantee.title, d: FACTS.guarantee.terms },
        { t: "College credit through CU Denver", d: "Eligible after successful completion of Semester 2. Registration and credit fees are covered." },
      ]
    : [
        { t: "Hands-on, not a lecture", d: "Teachers learn AI by working with it directly, on real tasks from their own work." },
        { t: "For private, independent and boarding schools", d: "Shaped around how your school runs, your calendar and your staff." },
        { t: "Shaped with you", d: "Workshop format, participation and pricing are agreed in conversation, not listed." },
      ];
}

export function Proof({ cfg }: { cfg: FunnelConfig }) {
  const b2c = cfg.id === "b2c";
  const creds = FACTS.credibility.filter((c) => !c.startsWith("College"));
  return (
    <section className="bg-paper-2 py-20 sm:py-28">
      <div className="wrap grid gap-14 lg:grid-cols-12">
        {b2c ? (
          <Reveal as="blockquote" className="lg:col-span-7">
            <p className="font-serif text-[clamp(1.5rem,3vw,2.4rem)] leading-snug">“{PARENT_QUOTES[1].text}”</p>
            <footer className="mt-5 text-sm"><span className="font-semibold">{PARENT_QUOTES[1].who}</span><span className="text-ink-3"> · {PARENT_QUOTES[1].role}</span></footer>
          </Reveal>
        ) : (
          <Reveal className="lg:col-span-7">
            <p className="eyebrow">Who’s behind it</p>
            <p className="font-serif text-[clamp(1.5rem,3vw,2.4rem)] leading-snug">Two engineers who spent twenty years each shipping products at scale, who teach the way they worked: a real problem, a small team, and the work reviewed by people who have done it.</p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {FACTS.founders.map((f) => (
                <div key={f.name}><p className="font-serif text-xl">{f.name}</p><p className="eyebrow !mb-0 mt-1 !text-violet before:hidden">{f.role}</p><p className="mt-2 text-[0.9rem] text-ink-2">{f.bio}</p></div>
              ))}
            </div>
          </Reveal>
        )}
        <ul className="divide-y divide-ink/10 border-y border-ink/10 lg:col-span-5 lg:self-start">
          {glance(cfg.id).map((g, i) => (
            <Reveal as="li" key={g.t} delay={i * 0.08} className="py-4">
              <p className="font-serif text-xl leading-tight">{g.t}</p><p className="mt-1 text-[0.88rem] text-ink-2">{g.d}</p>
            </Reveal>
          ))}
        </ul>
        <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-medium text-ink-2 lg:col-span-12">{creds.map((c) => <li key={c}>{c}</li>)}</ul>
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
        <h2 className="display max-w-[22ch] text-[clamp(2.2rem,5.4vw,4.6rem)]"><MaskLines inView as="span" lines={b2c ? ["Every young person deserves to build something real."] : ["Let’s talk about AI for your teachers."]} /></h2>
        <Reveal delay={0.2} className="mt-9 flex flex-col items-start gap-4">
          <Button variant="light" onClick={() => openApply("final")}>{cfg.hero.cta}</Button>
          <p className="text-sm text-white/65">{b2c ? FACTS.cohorts : "A conversation, not a pitch. Formats and pricing are shaped to your school."}</p>
        </Reveal>
      </div>
    </section>
  );
}
