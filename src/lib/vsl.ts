import type { FunnelConfig } from "@/config/types";

/** Literal env access so Next inlines the values at build time. Env wins over config so the VSLs can be dropped in without a code change. */
export function vslAssets(cfg: FunnelConfig) {
  const b2c = cfg.id === "b2c";
  return {
    src: (b2c ? process.env.NEXT_PUBLIC_VSL_URL_B2C : process.env.NEXT_PUBLIC_VSL_URL_B2B) || cfg.vsl.src,
    webm: (b2c ? process.env.NEXT_PUBLIC_VSL_WEBM_URL_B2C : process.env.NEXT_PUBLIC_VSL_WEBM_URL_B2B) || cfg.vsl.webm,
    poster: (b2c ? process.env.NEXT_PUBLIC_VSL_POSTER_B2C : process.env.NEXT_PUBLIC_VSL_POSTER_B2B) || cfg.vsl.poster,
    captions: (b2c ? process.env.NEXT_PUBLIC_VSL_CAPTIONS_B2C : process.env.NEXT_PUBLIC_VSL_CAPTIONS_B2B) || cfg.vsl.captionsSrc,
  };
}
