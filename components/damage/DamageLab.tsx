"use client";

import { useState } from "react";
import CritCalc from "@/components/CritCalc";
import ShowcaseTab from "@/components/damage/ShowcaseTab";

type TabId = "crit" | "showcase";

const TABS: { id: TabId; label: string }[] = [
  { id: "crit", label: "Crit" },
  { id: "showcase", label: "Showcase" },
];

export default function DamageLab() {
  const [tab, setTab] = useState<TabId>("showcase");

  return (
    <main className="relative min-h-[100dvh] overflow-x-clip pt-24 sm:pt-28 md:pt-32 pb-20">
      {/* BIG BACKGROUND TEXT */}
      <div className="absolute inset-x-0 top-0 z-[6] flex items-center justify-center pointer-events-none pt-16 md:pt-20">
        <div className="text-[24vw] md:text-[16vw] font-heading font-bold tracking-widest opacity-[0.07] animate-float select-none text-genshin-accent">
          DAMAGE
        </div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto w-full min-w-0 px-3.5 sm:px-6 md:px-10 lg:px-14">
        <header className="animate-fade-up mb-8">
          <p className="flex items-center gap-3 text-[11px] md:text-xs tracking-[0.35em] uppercase text-theme-text-muted mb-4">
            <span className="w-8 h-px bg-theme-border-hover" />
            Damage Math · Genshin Impact
          </p>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold tracking-wide font-heading">
            Damage Lab
          </h1>
          <p className="mt-4 max-w-xl text-theme-text-secondary leading-relaxed text-sm md:text-base">
            Nuke math for showcase hunters — real boss RES, the 20M damage cap,
            and the full buff stack from Bilibili & TikTok showcase players.
          </p>
        </header>

        {/* TAB SWITCH */}
        <div
          className="genshin-frame animate-fade-up inline-flex items-center gap-1 p-1 mb-8 bg-theme-bg-secondary/50"
          role="tablist"
          aria-label="Damage Lab tab"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 md:px-5 py-2 text-[11px] md:text-xs tracking-[0.25em] uppercase transition cursor-pointer ${
                tab === t.id
                  ? "text-theme-bg bg-genshin-gold"
                  : "text-theme-text-secondary hover:text-theme-text"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "crit" && <CritCalc embedded />}
        {tab === "showcase" && <ShowcaseTab />}

        <footer className="pt-12">
          <div className="flex items-center justify-between opacity-60 text-[11px] tracking-widest text-theme-text-muted">
            <span>LUNETTE GALLERY</span>
            <span className="hidden md:block">
              BOSS RES · BUFF STACKS · 20M CAP
            </span>
            <span>DAMAGE LAB</span>
          </div>
        </footer>
      </div>
    </main>
  );
}
