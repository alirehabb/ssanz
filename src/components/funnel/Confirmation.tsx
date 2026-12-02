"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { FUNNELS } from "@/config";
import { PRODUCTS } from "@/config/shared";
import type { FunnelId } from "@/config/types";
import { Arrow, MaskLines, Reveal } from "../ui/primitives";

export function Confirmation({ id }: { id: FunnelId }) {
  const cfg = FUNNELS[id], c = cfg.confirmation;
  const [name, setName] = useState(""), [requested, setRequested] = useState(false);
  useEffect(() => { try { setName(sessionStorage.getItem(`flinto.name.${id}`) ?? ""); setRequested(sessionStorage.getItem(`flinto.booking.${id}`) === "requested"); } catch {} }, [id]);
  return (
    <>
      <header className="wrap flex h-16 items-center gap-2.5">
        <Image src="/brand/icon.png" alt="" width={28} height={28} className="h-7 w-7" /><span className="text-[1.05rem] font-bold tracking-tight">Flintolabs</span>
        {id === "b2b" && <span className="ml-1 border-l border-line pl-3 text-sm text-ink-2">for Schools</span>}
      </header>
      <main id="main" className="wrap pb-24 pt-14 sm:pt-20">
        <p className="eyebrow mb-5 flex items-center gap-3"><span className="h-px w-8 bg-violet" />{requested ? "Request received" : c.eyebrow}</p>
        <h1 className="display text-[clamp(3rem,9vw,7.5rem)]" aria-live="polite"><MaskLines lines={[c.title(name)]} /></h1>

        <ol className="mt-16 grid gap-x-10 gap-y-8 border-t border-line pt-8 md:grid-cols-3">
          {c.steps.map((s, i) => (i === 0 && requested ? { title: "We’ll email you to schedule", body: "Expect a message from the Flintolabs team within one business day with times that work." } : s)).map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.1}>
              <span className="tnum text-sm text-violet">0{i + 1}</span>
              <h2 className="mt-2 font-serif text-[1.8rem] leading-tight">{s.title}</h2>
              <p className="mt-2 text-[0.95rem] text-ink-2">{s.body}</p>
            </Reveal>
          ))}
        </ol>

        <div className="mt-20 grid gap-14 lg:grid-cols-2">
          {[c.agenda, c.prepare].map((blk) => (
            <Reveal key={blk.title}>
              <h2 className="eyebrow mb-4">{blk.title}</h2>
              <ul className="divide-y divide-line border-y border-line">{blk.items.map((it) => <li key={it} className="py-3.5 text-[1.02rem]">{it}</li>)}</ul>
            </Reveal>
          ))}
        </div>

        {c.explore && (
          <section className="mt-24" aria-labelledby="explore">
            <h2 id="explore" className="display text-[clamp(2rem,4.6vw,3.6rem)]">{c.explore.title}</h2>
            <p className="mt-3 max-w-xl text-ink-2">{c.explore.body}</p>
            {id === "b2c" && <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PRODUCTS.slice(0, 4).map((p) => (
                <li key={p.name}><Image src={p.img} alt={p.name} width={480} height={300} className="aspect-[16/10] w-full rounded-[4px] object-cover ring-1 ring-ink/10" /><p className="mt-2 font-serif text-xl">{p.name}</p><p className="text-xs text-ink-3">{p.by}</p></li>
              ))}
            </ul>}
            <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
              {c.explore.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-2 font-semibold underline-offset-4 hover:text-violet hover:underline">{l.label}<Arrow className="transition-transform group-hover:translate-x-1" /></a>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
