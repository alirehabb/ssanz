"use client";
import { b2b } from "@/config/b2b";
import { vslAssets } from "@/lib/vsl";
import { useApply } from "./apply-context";
import { VslPlayer } from "./VslPlayer";

/**
 * B2B VSL: the school-leader-facing motion-design film about teacher AI workshops.
 * Supply it with NEXT_PUBLIC_VSL_URL_B2B (+ optional _WEBM_URL_, _POSTER_, _CAPTIONS_) or `vsl.*` in src/config/b2b.ts.
 * Until then the poster is typographic: no student footage, no student products.
 */
export function SchoolsVsl() {
  const { openApply } = useApply();
  const a = vslAssets(b2b);
  const art = (
    <div className="absolute inset-0 overflow-hidden bg-violet-deep">
      <div className="absolute inset-0 opacity-[0.18]" style={{ backgroundImage: "linear-gradient(rgb(255 255 255/0.5) 1px,transparent 1px)", backgroundSize: "100% 14.28%" }} />
      <div className="absolute inset-x-[6%] top-[22%] flex items-start justify-between border-t border-white/30 text-white/70">
        {b2b.journey.stages.map((s, i) => (
          <div key={s.key} className="fx-fade -mt-1 flex flex-col items-start gap-2" style={{ ["--d" as string]: `${0.3 + i * 0.12}s` }}>
            <span className="h-2 w-2 rounded-full bg-amber" /><span className="text-[0.62rem] uppercase tracking-[0.18em] sm:text-xs">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
  return <VslPlayer funnel="b2b" title={b2b.vsl.title} kicker={b2b.vsl.kicker} art={art} posterImage={a.poster} youtube={a.youtube} src={a.src} webm={a.webm} captionsSrc={a.captions} ctaLabel={b2b.hero.cta} onCta={() => openApply("vsl")} />;
}
