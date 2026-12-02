"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { FunnelId } from "@/config/types";
import { track } from "@/lib/analytics";

type Ctx = { open: boolean; openApply: (where?: string) => void; closeApply: (mode?: "back" | "silent") => void };
const C = createContext<Ctx>({ open: false, openApply: () => {}, closeApply: () => {} });
export const useApply = () => useContext(C);

/**
 * The application is a full-screen layer. `#apply` in the URL opens it, so the browser Back button closes it
 * and a shared `…#apply` link opens it. Opening adds one history entry; closing removes that same entry.
 */
export function ApplyProvider({ funnel, children }: { funnel: FunnelId; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pushed = useRef(false);
  useEffect(() => {
    const sync = () => setOpen(location.hash === "#apply");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const openApply = useCallback((where?: string) => { track("cta_click", funnel, { location: where ?? "other" }); pushed.current = true; location.hash = "apply"; }, [funnel]);
  const closeApply = useCallback((mode: "back" | "silent" = "back") => {
    if (mode === "silent" || location.hash !== "#apply") { setOpen(false); return; }
    if (pushed.current) { pushed.current = false; history.back(); }                       // pops the entry openApply pushed
    else { history.replaceState(null, "", location.pathname + location.search); setOpen(false); } // opened by a shared #apply link
  }, []);
  return <C.Provider value={{ open, openApply, closeApply }}>{children}</C.Provider>;
}
