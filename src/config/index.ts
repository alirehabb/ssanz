import { b2c } from "./b2c";
import { b2b } from "./b2b";
import type { FunnelConfig, FunnelId } from "./types";
export const FUNNELS: Record<FunnelId, FunnelConfig> = { b2c, b2b };
