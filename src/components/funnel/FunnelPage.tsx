"use client";
import { useEffect } from "react";
import { FUNNELS } from "@/config";
import type { FunnelId } from "@/config/types";
import { track } from "@/lib/analytics";
import { captureAttribution } from "@/lib/attribution";
import { ApplyProvider } from "./apply-context";
import { Application } from "./Application";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { Journey } from "./Journey";
import { Products } from "./Products";
import { FinalCta, Proof } from "./Sections";

export function FunnelPage({ id }: { id: FunnelId }) {
  const cfg = FUNNELS[id];
  useEffect(() => { captureAttribution(); track("funnel_visit", id); }, [id]);
  const b2c = id === "b2c";
  return (
    <ApplyProvider>
      <Header cfg={cfg} />
      <main id="main">
        <Hero cfg={cfg} />
        <Products
          eyebrow={b2c ? "What students have built" : "Evidence of the work"}
          title={b2c ? "What your child could build." : "Real products, built by students."}
          sub={b2c ? "Every product below was designed, built and shipped by the student who made it. Their idea, their decisions, their name on it." : "Each was designed, built and shipped by a student in the residency, then published for real people to use."} />
        <Journey cfg={cfg} />
        <Proof cfg={cfg} />
        <FinalCta cfg={cfg} />
      </main>
      <footer className="bg-night px-5 py-8 text-center text-xs text-white/45">© 2026 Flintolabs · The pre-college AI residency</footer>
      <Application cfg={cfg} />
    </ApplyProvider>
  );
}
