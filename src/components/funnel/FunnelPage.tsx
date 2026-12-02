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
  return (
    <ApplyProvider funnel={id}>
      <Header cfg={cfg} />
      <main id="main">
        <Hero cfg={cfg} />
        <Journey cfg={cfg} />
        {/* Student products belong to the parent funnel only. The school funnel sells teacher workshops. */}
        {id === "b2c" && (
          <Products eyebrow="What students have built" title="What your child could build."
            sub="Every product below was designed, built and shipped by the student who made it. Their idea, their decisions, their name on it." />
        )}
        <Proof cfg={cfg} />
        <FinalCta cfg={cfg} />
      </main>
      <footer className="bg-night px-5 py-8 text-center text-xs text-white/45">© 2026 Flintolabs · {id === "b2c" ? "The pre-college AI residency" : "AI workshops for schools"}</footer>
      <Application cfg={cfg} />
    </ApplyProvider>
  );
}
