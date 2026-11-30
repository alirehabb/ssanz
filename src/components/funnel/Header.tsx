"use client";
import Image from "next/image";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import type { FunnelConfig } from "@/config/types";
import { useApply } from "./apply-context";
import { Arrow } from "../ui/primitives";

export function Header({ cfg }: { cfg: FunnelConfig }) {
  const { openApply } = useApply();
  const { scrollY } = useScroll();
  const [past, setPast] = useState(false), [solid, setSolid] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => { setPast(y > 520); setSolid(y > 24); });
  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${solid ? "border-b border-line bg-paper" : "border-b border-transparent"}`}>
      <div className="wrap flex h-16 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Image src="/brand/icon.png" alt="" width={28} height={28} priority className="h-7 w-7" />
          <span className="text-[1.05rem] font-bold tracking-tight">Flintolabs</span>
          {cfg.id === "b2b" && <span className="ml-1 hidden border-l border-line pl-3 text-sm text-ink-2 sm:inline">for Schools</span>}
        </div>
        <AnimatePresence>
          {past && (
            <motion.button key="cta" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4 }}
              onClick={openApply} className="group inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet">
              {cfg.id === "b2c" ? "Explore the residency" : "Explore a partnership"}<Arrow className="transition-transform group-hover:translate-x-0.5" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
