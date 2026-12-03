import type { FunnelConfig } from "@/config/types";

/** Accepts a bare 11-character id or any YouTube URL (youtu.be/ID, watch?v=ID, embed/ID, shorts/ID). */
export function youtubeId(v?: string): string | undefined {
  const s = v?.trim();
  if (!s) return undefined;
  const ok = (id?: string | null) => (id && /^[\w-]{11}$/.test(id) ? id : undefined);
  if (ok(s)) return s;
  try {
    const u = new URL(s);
    return ok(u.hostname === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v") ?? u.pathname.split("/").filter(Boolean).pop());
  } catch { return undefined; }
}

/** Literal env access so Next inlines the values at build time. Env wins over config so the VSLs can be dropped in without a code change. */
export function vslAssets(cfg: FunnelConfig) {
  const b2c = cfg.id === "b2c";
  return {
    youtube: youtubeId((b2c ? process.env.NEXT_PUBLIC_VSL_YOUTUBE_B2C : process.env.NEXT_PUBLIC_VSL_YOUTUBE_B2B) || cfg.vsl.youtube),
    src: (b2c ? process.env.NEXT_PUBLIC_VSL_URL_B2C : process.env.NEXT_PUBLIC_VSL_URL_B2B) || cfg.vsl.src,
    webm: (b2c ? process.env.NEXT_PUBLIC_VSL_WEBM_URL_B2C : process.env.NEXT_PUBLIC_VSL_WEBM_URL_B2B) || cfg.vsl.webm,
    poster: (b2c ? process.env.NEXT_PUBLIC_VSL_POSTER_B2C : process.env.NEXT_PUBLIC_VSL_POSTER_B2B) || cfg.vsl.poster,
    captions: (b2c ? process.env.NEXT_PUBLIC_VSL_CAPTIONS_B2C : process.env.NEXT_PUBLIC_VSL_CAPTIONS_B2B) || cfg.vsl.captionsSrc,
  };
}
