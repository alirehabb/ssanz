"use client";
import Image from "next/image";
import { motion } from "motion/react";
import { PRODUCTS } from "@/config/shared";
import { ImageReveal, MaskLines, Reveal } from "../ui/primitives";


export function Products({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <section className="py-20 sm:py-28">
      <div className="wrap">
        <div className="mb-10 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="eyebrow mb-4 flex items-center gap-3"><span className="h-px w-8 bg-violet" />{eyebrow}</p>
            <h2 className="display text-[clamp(2rem,4.4vw,3.6rem)]"><MaskLines inView as="span" lines={[title]} /></h2>
          </div>
          <Reveal className="lg:col-span-4 lg:col-start-9 lg:self-end"><p className="text-ink-2">{sub}</p></Reveal>
        </div>
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {PRODUCTS.slice(0, 4).map((p, i) => (
            <motion.article key={p.name} className="group" whileHover="h">
              <ImageReveal delay={(i % 3) * 0.08} className="aspect-[16/10] rounded-[4px] bg-night ring-1 ring-ink/10">
                <motion.div className="h-full w-full" variants={{ h: { scale: 1.035 } }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
                  <Image src={p.img} alt={`${p.name}: ${p.line}`} width={960} height={600} sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw" className="h-full w-full object-cover" />
                </motion.div>
              </ImageReveal>
              <div className="mt-4 flex items-baseline justify-between gap-4">
                <h3 className="font-serif text-[1.5rem] leading-none">{p.name}</h3>
                <span className="eyebrow !text-ink-3 !normal-case !tracking-normal text-right !text-[0.78rem]">{p.by}</span>
              </div>
              <p className="mt-2 max-w-[42ch] text-[0.95rem] leading-relaxed text-ink-2">{p.line}</p>
            </motion.article>
          ))}
        </div>
        <p className="mt-8 text-[0.78rem] text-ink-3">Frames from the demo clips Flintolabs publishes for each student’s product.</p>
      </div>
    </section>
  );
}
