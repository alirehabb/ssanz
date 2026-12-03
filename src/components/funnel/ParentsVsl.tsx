"use client";
import Image from "next/image";
import { b2c } from "@/config/b2c";
import { vslAssets } from "@/lib/vsl";
import { useApply } from "./apply-context";
import { VslPlayer } from "./VslPlayer";

/**
 * B2C VSL: the parent-facing motion-design film.
 * Supply it with NEXT_PUBLIC_VSL_URL_B2C (+ optional _WEBM_URL_, _POSTER_, _CAPTIONS_) or `vsl.*` in src/config/b2c.ts.
 * Until then the poster is built from real, published student-product frames.
 */
export function ParentsVsl() {
  const { openApply } = useApply();
  const a = vslAssets(b2c);
  const stills = [
    { src: "/work/folio.jpg", cls: "left-[5%] top-[14%] w-[34%] -rotate-3" },
    { src: "/work/Collegebuddy.jpg", cls: "right-[4%] top-[8%] w-[38%] rotate-2" },
    { src: "/work/style-ai.jpg", cls: "right-[22%] bottom-[8%] hidden w-[30%] -rotate-1 sm:block" },
  ];
  const art = (
    <div className="absolute inset-0 overflow-hidden bg-night">
      <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_85%_10%,rgb(124_58_237/0.45),transparent_70%)]" />
      {stills.map((s, i) => (
        <div key={s.src} className={`fx-rise absolute overflow-hidden rounded-[4px] shadow-[0_24px_60px_-18px_rgb(0_0_0/0.7)] ring-1 ring-white/10 ${s.cls}`} style={{ ["--d" as string]: `${0.2 + i * 0.15}s` }}>
          <Image src={s.src} alt="" width={480} height={300} sizes="(max-width:1024px) 40vw, 320px" priority={i < 2} className="h-auto w-full" />
        </div>
      ))}
    </div>
  );
  return <VslPlayer funnel="b2c" title={b2c.vsl.title} kicker={b2c.vsl.kicker} art={art} posterImage={a.poster} youtube={a.youtube} src={a.src} webm={a.webm} captionsSrc={a.captions} ctaLabel={b2c.hero.cta} onCta={() => openApply("vsl")} />;
}
