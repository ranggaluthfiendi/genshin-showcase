"use client";

import { useEffect, useMemo, useState } from "react";
import { formatNum } from "@/lib/damage";
import { useLanguage } from "@/components/LanguageProvider";

function formatWithDots(raw: string): string {
  const [intPart, decPart] = raw.split(".");
  const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decPart !== undefined ? `${intFormatted},${decPart}` : intFormatted;
}

function parseToRaw(value: string, useDots: boolean): string {
  let t = value.trim();
  if (useDots) {
    t = t.replace(/\./g, "").replace(/,/g, ".");
  } else {
    t = t.replace(/,/g, ".");
  }
  const m = /^(\d*)(\.?)(\d*)$/.exec(t);
  if (!m) return "";
  return m[1] + m[2] + m[3];
}

export default function CritCalc({ embedded = false }: { embedded?: boolean }) {
  const { t } = useLanguage();
  const [baseRaw, setBaseRaw] = useState("1000");
  const [cdmgRaw, setCdmgRaw] = useState("150");
  const [rateRaw, setRateRaw] = useState("60");
  const [hitsRaw, setHitsRaw] = useState("10");
  const [useDots, setUseDots] = useState(true);

  // Restore saved crit calculator inputs on initial mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem("lunette_crit_calc");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.baseRaw !== undefined) setBaseRaw(parsed.baseRaw);
        if (parsed.cdmgRaw !== undefined) setCdmgRaw(parsed.cdmgRaw);
        if (parsed.rateRaw !== undefined) setRateRaw(parsed.rateRaw);
        if (parsed.hitsRaw !== undefined) setHitsRaw(parsed.hitsRaw);
        if (parsed.useDots !== undefined) setUseDots(parsed.useDots);
      }
    } catch {
      // ignore
    }
  }, []);

  // Debounced auto-save of crit calculator inputs
  useEffect(() => {
    if (typeof window === "undefined") return;
    const timeout = setTimeout(() => {
      try {
        localStorage.setItem(
          "lunette_crit_calc",
          JSON.stringify({ baseRaw, cdmgRaw, rateRaw, hitsRaw, useDots })
        );
      } catch {
        // ignore
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [baseRaw, cdmgRaw, rateRaw, hitsRaw, useDots]);

  const baseVal = parseFloat(baseRaw);
  const cdmgVal = parseFloat(cdmgRaw);
  const rateVal = parseFloat(rateRaw);
  const hitsVal = parseFloat(hitsRaw);

  const results = useMemo(() => {
    const b = isNaN(baseVal) ? 0 : baseVal;
    const c = isNaN(cdmgVal) ? 0 : cdmgVal;
    const r = isNaN(rateVal) ? 0 : Math.min(100, Math.max(0, rateVal));
    const h = isNaN(hitsVal) ? 0 : Math.max(0, Math.floor(hitsVal));

    const critHit = b * (1 + c / 100);
    const bonus = critHit - b;
    const expected = b * (1 + (c / 100) * (r / 100));
    const expectedCrits = h * (r / 100);
    const averageHitsPerCrit = r === 0 ? Infinity : 100 / r;

    return {
      critHit,
      bonus,
      expected,
      expectedCrits,
      averageHitsPerCrit,
      ratio: b === 0 ? 0 : critHit / b,
    };
  }, [baseVal, cdmgVal, rateVal, hitsVal]);

  const baseDisplay = useDots ? formatWithDots(baseRaw) : baseRaw;
  const cdmgDisplay = useDots ? formatWithDots(cdmgRaw) : cdmgRaw;
  const rateDisplay = useDots ? formatWithDots(rateRaw) : rateRaw;
  const hitsDisplay = useDots ? formatWithDots(hitsRaw) : hitsRaw;

  const inner = (
    <div className={embedded ? "" : "relative z-10 px-6 md:px-20"}>
      {!embedded && (
        <header className="animate-fade-up mb-8">
          <p className="flex items-center gap-3 text-[11px] md:text-xs tracking-[0.35em] uppercase text-theme-text-muted mb-4">
            <span className="w-8 h-px bg-theme-border-hover" />
            {t("crit.subtitle")}
          </p>
          <h1 className="text-5xl md:text-7xl font-bold tracking-wide font-heading">
            {t("crit.title")}
          </h1>
          <p className="mt-5 max-w-xl text-theme-text-secondary leading-relaxed text-sm md:text-base">
            {t("crit.desc")}
          </p>
        </header>
      )}

      {/* INPUTS */}
      <section className="animate-fade-up grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mb-8">
        <Input
          label={t("crit.baseDamage")}
          hint={t("crit.baseHint")}
          icon={<SwordIcon />}
          value={baseDisplay}
          onChange={(v) => setBaseRaw(parseToRaw(v, useDots))}
          accent="#f4cd68"
        />
        <Input
          label={t("crit.cdmg")}
          hint={t("crit.cdmgHint")}
          icon={<BoltIcon />}
          value={cdmgDisplay}
          onChange={(v) => setCdmgRaw(parseToRaw(v, useDots))}
          suffix="%"
          accent="#ff5335"
        />
        <Input
          label={t("crit.rate")}
          hint={t("crit.rateHint")}
          icon={<CrosshairIcon />}
          value={rateDisplay}
          onChange={(v) => setRateRaw(parseToRaw(v, useDots))}
          suffix="%"
          accent="#6ae2d9"
        />
      </section>

      {/* THOUSAND SEPARATOR TOGGLE */}
      <div className="animate-fade-up flex flex-wrap items-center gap-3 mb-10" style={{ animationDelay: "60ms" }}>
        <span className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted">
          {t("crit.separator")}
        </span>
        <button
          onClick={() => setUseDots((d) => !d)}
          className={`relative w-14 h-7 border transition-colors cursor-pointer ${
            useDots
              ? "bg-genshin-accent border-genshin-accent"
              : "bg-theme-bg-secondary border-theme-border"
          }`}
          aria-label={t("crit.separator")}
        >
          <span
            className={`absolute top-1 w-5 h-5 transition-all duration-200 ${
              useDots
                ? "right-1 bg-theme-bg"
                : "left-1 bg-theme-text-muted"
            }`}
          />
        </button>
        <span className="text-xs tracking-widest text-theme-text-muted">
          {useDots ? "1.000.000" : "1000000"}
        </span>
      </div>

      {/* RESULTS */}
      <section className="animate-fade-up grid md:grid-cols-3 gap-4 md:gap-6 mb-10" style={{ animationDelay: "120ms" }}>
        <ResultCard
          label={t("crit.critHit")}
          icon={<BoltIcon />}
          value={formatNum(results.critHit)}
          note={`×${results.ratio.toFixed(2)} of raw`}
          accent="#f4cd68"
          big
        />
        <ResultCard
          label={t("crit.bonusAdded")}
          icon={<StarIcon />}
          value={`+${formatNum(results.bonus)}`}
          note={t("crit.bonusNote")}
          accent="#ff5335"
        />
        <ResultCard
          label={t("crit.avgDamage")}
          icon={<CrosshairIcon />}
          value={formatNum(results.expected)}
          note={`${t("crit.avgNote")}: ${rateDisplay || "0"}%`}
          accent="#6ae2d9"
        />
      </section>

      {/* ===== CRIT PREDICTION ===== */}
      <section className="genshin-frame animate-fade-up bg-theme-card/60 backdrop-blur-sm p-6 mb-10" style={{ animationDelay: "160ms" }}>
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <h2 className="flex items-center gap-3 text-sm md:text-base tracking-[0.25em] uppercase text-theme-text-secondary">
            <span className="w-2 h-2 bg-genshin-accent rounded-full animate-twinkle" />
            {t("crit.prediction")}
          </h2>
          <div className="h-px flex-1 bg-theme-border" />
        </div>

          <div className="grid md:grid-cols-[240px_1fr] gap-6">
            {/* Number of hits input */}
            <label className="genshin-frame block bg-theme-bg-secondary/60 p-4">
              <span className="flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase text-theme-text-muted mb-1">
                <SwordIcon />
                {t("crit.numHits")}
              </span>
              <span className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={hitsDisplay}
                  onChange={(e) => setHitsRaw(parseToRaw(e.target.value, useDots))}
                  className="w-full bg-transparent text-2xl font-bold text-theme-text outline-none"
                />
              </span>
              <span className="mt-1 block h-0.5 w-full" style={{ backgroundColor: "#6ae2d9", opacity: 0.5 }} />
            </label>

            {/* Predictions */}
            <div className="grid sm:grid-cols-2 gap-4">
              <PredictionCard
                label={t("crit.expectedCrits")}
                icon={<BoltIcon />}
                value={formatNum(results.expectedCrits)}
                note={`(${hitsDisplay || "0"} hits @ ${rateDisplay || "0"}%)`}
                accent="#ff5335"
              />
              <PredictionCard
                label={t("crit.oneCritEvery")}
                icon={<CrosshairIcon />}
                value={
                  results.averageHitsPerCrit === Infinity
                    ? "—"
                    : `~${results.averageHitsPerCrit.toFixed(1)} hits`
                }
                note={`@ ${rateDisplay || "0"}% Crit Rate`}
                accent="#f4cd68"
              />
            </div>
          </div>
        </section>

        {/* FORMULA */}
        <section className="genshin-frame animate-fade-up bg-theme-card/60 backdrop-blur-sm px-6 py-6" style={{ animationDelay: "200ms" }}>
          <h2 className="flex items-center gap-3 text-sm md:text-base tracking-[0.25em] uppercase text-theme-text-secondary mb-4">
            <span className="w-2 h-2 bg-genshin-accent rounded-full" />
            {t("crit.howItWorks")}
          </h2>
          <div className="space-y-2 text-sm text-theme-text-secondary leading-relaxed">
            <p>
              <span className="text-theme-text">Crit Hit</span> = Raw ×{" "}
              <span className="text-genshin-accent">(1 + Crit DMG / 100)</span>
            </p>
            <p>
              <span className="text-theme-text">Average</span> = Raw ×{" "}
              <span className="text-genshin-accent">
                (1 + Crit DMG × Crit Rate / 10,000)
              </span>
            </p>
            <p className="text-theme-text-muted text-xs mt-3">
              1,000 raw with 150% Crit DMG deals{" "}
              <span className="text-theme-text">2,500</span> on a crit.
            </p>
          </div>
        </section>

        {/* FOOTER */}
        {!embedded && (
          <footer className="pt-12">
            <div className="flex items-center justify-between opacity-60 text-[11px] tracking-widest text-theme-text-muted">
              <span>LUNETTE GALLERY</span>
              <span className="hidden md:block">PURE CRIT MATH</span>
              <span>CRIT CALCULATOR</span>
            </div>
          </footer>
        )}
      </div>
  );

  if (embedded) return inner;

  return (
    <main className="relative min-h-screen overflow-x-clip pt-28 md:pt-32 pb-20">
      {/* BIG BACKGROUND TEXT */}
      <div className="absolute inset-x-0 top-0 z-[6] flex items-center justify-center pointer-events-none pt-16 md:pt-20">
        <div className="text-[24vw] md:text-[16vw] font-heading font-bold tracking-widest opacity-[0.07] animate-float select-none text-genshin-accent">
          CRIT
        </div>
      </div>
      {inner}
    </main>
  );
}

function Input({
  label,
  hint,
  icon,
  value,
  onChange,
  suffix,
  accent,
  disabled,
}: {
  label: string;
  hint: string;
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  accent?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={`genshin-frame block bg-theme-card/60 backdrop-blur-sm p-5 transition-shadow focus-within:shadow-[0_0_0_1px_var(--genshin-gold)] ${
        disabled ? "opacity-50" : ""
      }`}
    >
      <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-1">
        <span style={{ color: accent }} className="shrink-0">
          {icon}
        </span>
        {label}
      </span>
      <span className="block text-[10px] md:text-[11px] text-theme-text-muted mb-4">
        {hint}
      </span>
      <span className="flex items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent text-2xl md:text-3xl font-bold text-theme-text outline-none disabled:cursor-not-allowed"
          style={{ accentColor: accent }}
        />
        {suffix && (
          <span className="text-lg md:text-xl font-bold" style={{ color: accent }}>
            {suffix}
          </span>
        )}
      </span>
      <span className="mt-1 block h-0.5 w-full transition-colors" style={{ backgroundColor: accent, opacity: 0.5 }} />
    </label>
  );
}

function ResultCard({
  label,
  icon,
  value,
  note,
  accent,
  big = false,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  note: string;
  accent: string;
  big?: boolean;
}) {
  return (
    <div
      className="relative overflow-hidden border px-6 py-6 transition-all duration-300"
      style={{ borderColor: `${accent}55` }}
    >
      <span
        className="absolute inset-x-0 top-0 h-0.5"
        style={{ backgroundColor: accent }}
      />
      <span
        className="absolute -right-4 -top-6 text-[7rem] font-heading leading-none opacity-10 select-none"
        style={{ color: accent }}
      >
        ★
      </span>
      <div className="flex items-center gap-3 mb-3">
        <span style={{ color: accent }}>{icon}</span>
        <p className="text-[10px] md:text-[11px] tracking-[0.25em] uppercase text-theme-text-muted">
          {label}
        </p>
      </div>
      <p
        className={`font-bold ${big ? "text-4xl md:text-5xl" : "text-3xl md:text-4xl"}`}
        style={{ color: accent }}
      >
        {value}
      </p>
      <p className="mt-2 text-[11px] text-theme-text-muted">{note}</p>
    </div>
  );
}

function PredictionCard({
  label,
  icon,
  value,
  note,
  accent,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  note: string;
  accent: string;
}) {
  return (
    <div
      className="relative overflow-hidden border px-5 py-5 transition-all duration-300"
      style={{ borderColor: `${accent}55` }}
    >
      <span className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: accent }} />
      <div className="flex items-center gap-3 mb-3">
        <span style={{ color: accent }}>{icon}</span>
        <p className="text-[10px] md:text-[11px] tracking-[0.25em] uppercase text-theme-text-muted">
          {label}
        </p>
      </div>
      <p className="text-2xl md:text-3xl font-bold" style={{ color: accent }}>
        {value}
      </p>
      <p className="mt-2 text-[11px] text-theme-text-muted">{note}</p>
    </div>
  );
}

function SwordIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="M13 19l6-6" />
      <path d="M16 16l4 4" />
      <path d="M19 21l2-2" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function CrosshairIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    </svg>
  );
}
