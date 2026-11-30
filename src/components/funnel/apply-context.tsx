"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const Ctx = createContext<{ open: boolean; openApply: () => void; closeApply: () => void }>({ open: false, openApply: () => {}, closeApply: () => {} });
export const useApply = () => useContext(Ctx);

/** The application opens as a full-screen layer. `#apply` in the URL opens it (shareable, back-button friendly). */
export function ApplyProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const sync = () => setOpen(location.hash === "#apply");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const openApply = useCallback(() => { location.hash = "apply"; }, []);
  const closeApply = useCallback(() => { history.pushState("", document.title, location.pathname + location.search); setOpen(false); }, []);
  return <Ctx.Provider value={{ open, openApply, closeApply }}>{children}</Ctx.Provider>;
}
