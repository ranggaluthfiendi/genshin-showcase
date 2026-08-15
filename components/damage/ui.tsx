"use client";

import type { ReactNode } from "react";

export const ACCENTS = {
  gold: "#f4cd68",
  red: "#ff5335",
  teal: "#6ae2d9",
  purple: "#b56ee0",
} as const;

export function SectionTitle({
  children,
  accent = ACCENTS.gold,
}: {
  children: ReactNode;
  accent?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 mb-6">
      <h2 className="flex items-center gap-3 text-sm md:text-base tracking-[0.25em] uppercase text-theme-text-secondary">
        <span
          className="w-2 h-2 rounded-full animate-twinkle"
          style={{ backgroundColor: accent }}
        />
        {children}
      </h2>
      <div className="h-px flex-1 bg-theme-border" />
    </div>
  );
}

export function Panel({
  children,
  className = "",
  delay,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <section
      className={`genshin-frame animate-fade-up bg-theme-card/60 backdrop-blur-sm p-6 ${className}`}
      style={delay !== undefined ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </section>
  );
}

export function Field({
  label,
  hint,
  icon,
  value,
  onChange,
  suffix,
  accent = ACCENTS.gold,
  disabled,
}: {
  label: string;
  hint: string;
  icon: ReactNode;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  accent?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={`genshin-frame block bg-theme-bg-secondary/50 p-5 transition-shadow focus-within:shadow-[0_0_0_1px_var(--genshin-gold)] ${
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
      <span
        className="mt-1 block h-0.5 w-full transition-colors"
        style={{ backgroundColor: accent, opacity: 0.5 }}
      />
    </label>
  );
}

export function Chip({
  active,
  onClick,
  children,
  title,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`px-3 py-1.5 text-[10px] tracking-widest uppercase border transition cursor-pointer ${
        active
          ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
          : "border-theme-border text-theme-text-muted hover:text-theme-text"
      }`}
    >
      {children}
    </button>
  );
}

export function ToggleRow({
  id,
  label,
  desc,
  checked,
  onChange,
  accent = ACCENTS.gold,
}: {
  id: string;
  label: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  accent?: string;
}) {
  return (
    <label className="flex items-start gap-3 px-4 py-3 border border-theme-border-light cursor-pointer transition-colors hover:border-theme-border-hover">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 shrink-0 accent-[var(--genshin-gold)]"
        aria-label={id}
      />
      <span className="min-w-0">
        <span
          className="block text-xs md:text-sm tracking-[0.15em] uppercase"
          style={{ color: checked ? accent : "var(--theme-text)" }}
        >
          {label}
        </span>
        <span className="block text-[11px] text-theme-text-muted mt-0.5">
          {desc}
        </span>
      </span>
    </label>
  );
}

export function StatBox({
  label,
  value,
  note,
  accent = ACCENTS.gold,
  big = false,
  icon,
}: {
  label: string;
  value: string;
  note?: string;
  accent?: string;
  big?: boolean;
  icon?: ReactNode;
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
      <div className="flex items-center gap-3 mb-2">
        {icon && <span style={{ color: accent }}>{icon}</span>}
        <p className="text-[10px] md:text-[11px] tracking-[0.25em] uppercase text-theme-text-muted">
          {label}
        </p>
      </div>
      <p
        className={`font-bold ${big ? "text-3xl md:text-5xl" : "text-2xl md:text-4xl"}`}
        style={{ color: accent }}
      >
        {value}
      </p>
      {note && (
        <p className="mt-2 text-[11px] text-theme-text-muted">{note}</p>
      )}
    </div>
  );
}

export function MitigationRow({
  defMult,
  resMult,
  resShred,
}: {
  defMult: number;
  resMult: number;
  resShred: number;
}) {
  const rows: [string, number][] = [
    ["DEF Mult", defMult],
    ["RES Mult", resMult],
    ["Total Mitigation", defMult * resMult],
  ];
  return (
    <div className="mt-4 grid sm:grid-cols-3 gap-3 text-xs text-theme-text-secondary">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="border border-theme-border-light px-4 py-3 flex items-center justify-between gap-2"
        >
          <span className="text-theme-text-muted tracking-widest uppercase">
            {label}
          </span>
          <span className="text-genshin-accent font-semibold">
            ×{value.toFixed(3)}
          </span>
        </div>
      ))}
      <div className="sr-only">RES Shred {resShred.toFixed(0)}%</div>
    </div>
  );
}

export function SwordIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" />
      <line x1="13" y1="19" x2="19" y2="13" />
      <line x1="16" y1="16" x2="20" y2="20" />
      <line x1="19" y1="21" x2="21" y2="19" />
    </svg>
  );
}

export function BoltIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

export function StarIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function CrownIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14v2H5v-2z" fill="currentColor" fillOpacity="0.2" />
    </svg>
  );
}

export function GearIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function LockIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function UnlockIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 9.9-1" />
    </svg>
  );
}

export function ChartBarIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
      <line x1="2" y1="20" x2="22" y2="20" />
    </svg>
  );
}

export function SparklesIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 3l1.912 4.888L18.8 9.8l-4.888 1.912L12 16.6l-1.912-4.888L5.2 9.8l4.888-1.912L12 3z" />
      <path d="M19 16l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z" />
    </svg>
  );
}

export function CheckIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function CrosshairIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}

export function ShieldIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    </svg>
  );
}

export function FlameIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 22c4.4 0 8-3.6 8-8 0-3.5-2-6-4-7.5C14.5 7.5 14 8 13.5 8.5 13 7 12 5 12 3c0 2.5-1.5 4-3 5.5C7 10 6 11 6 14c0 4.4 3.6 8 6 8Z" />
    </svg>
  );
}

export function PotionIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M10 2h4M10 2v6l-6 9a4 4 0 0 0 3.5 6h9A4 4 0 0 0 20 17l-6-9V2" />
      <path d="M8 15h8" />
    </svg>
  );
}

export function FlagIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 22V4" />
      <path d="M4 4h16l-3 4 3 4H4" />
    </svg>
  );
}

export function PlusIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function XIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

/** Small glyphs for the five artifact piece slots. */
export function PieceIcon({
  piece,
  size = 12,
}: {
  piece: string;
  size?: number;
}) {
  const s = { width: size, height: size };
  const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (piece.toLowerCase()) {
    case "flower":
      return (
        <svg viewBox="0 0 24 24" {...s} {...stroke}>
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          <path d="M12 9.8v-4M12 14.2v4M9.8 12h-4M14.2 12h4M10.2 10.2l-2.8-2.8M13.8 13.8l2.8 2.8M13.8 10.2l2.8-2.8M10.2 13.8l-2.8 2.8" />
        </svg>
      );
    case "plume":
      return (
        <svg viewBox="0 0 24 24" {...s} {...stroke}>
          <path d="M20 4c-6 0-12 3-14 9" />
          <path d="M20 4c0 6-3 12-9 14" />
          <path d="M20 4c-3 0-6 2-8 6" />
          <path d="M6 13l-3 6 6-3" />
        </svg>
      );
    case "sands":
      return (
        <svg viewBox="0 0 24 24" {...s} {...stroke}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4l3 2" />
          <path d="M5 4l2 2M19 4l-2 2" />
        </svg>
      );
    case "goblet":
      return (
        <svg viewBox="0 0 24 24" {...s} {...stroke}>
          <path d="M8 3h8M9 3v4a3 3 0 0 0 6 0V3" />
          <path d="M9 21h6M10 15l.5 6M14 15l-.5 6" />
          <path d="M8 3H6a4 4 0 0 0 4 4h0a4 4 0 0 0 4-4" />
        </svg>
      );
    case "circlet":
    default:
      return (
        <svg viewBox="0 0 24 24" {...s} {...stroke}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 4v2M12 18v2M4 12h2M18 12h2" />
        </svg>
      );
  }
}

export const ELEMENT_COLORS: Record<string, string> = {
  Pyro: "#ff5335",
  Hydro: "#4fc2f7",
  Cryo: "#8adce8",
  Electro: "#c05cef",
  Anemo: "#6ae2d9",
  Geo: "#f5c34d",
  Dendro: "#8ae25a",
  Physical: "#e0e0e0",
};

export function getElementColor(element?: string | null): string {
  if (!element) return ELEMENT_COLORS.Physical;
  const match = Object.keys(ELEMENT_COLORS).find(
    (k) => k.toLowerCase() === element.toLowerCase()
  );
  return match ? ELEMENT_COLORS[match] : ELEMENT_COLORS.Physical;
}

export function ElementIcon({
  element,
  icon,
  size = 16,
  showLabel = false,
  className = "",
}: {
  element: string;
  /** Data-URI / base64 or URL icon from /api/elements. */
  icon?: string;
  size?: number;
  showLabel?: boolean;
  className?: string;
}) {
  const color = getElementColor(element);
  if (!element) return null;

  return (
    <span className={`inline-flex items-center gap-1.5 shrink-0 ${className}`} title={element}>
      <span
        className="inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden"
        style={{
          width: size,
          height: size,
          background: `${color}22`,
          boxShadow: `inset 0 0 0 1px ${color}66`,
        }}
      >
        {icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={icon} alt={element} className="w-full h-full object-contain p-0.5" loading="lazy" />
        ) : (
          <span style={{ color, fontSize: Math.max(9, size * 0.55), lineHeight: 1 }}>✦</span>
        )}
      </span>
      {showLabel && (
        <span className="text-xs font-semibold" style={{ color }}>
          {element}
        </span>
      )}
    </span>
  );
}

/** Simple colored reaction glyphs (no CDN images exist for reactions). */
export function ReactionIcon({
  reaction,
  size = 16,
}: {
  reaction: string;
  size?: number;
}) {
  const lower = reaction.toLowerCase();
  const color =
    lower.includes("vapor") || lower.includes("melt")
      ? "#ff7a4d"
      : lower.includes("electro") || lower.includes("over")
        ? "#b78cff"
        : lower.includes("superconduct")
          ? "#9fe7ff"
          : lower.includes("swirl")
            ? "#7ee6c9"
            : lower.includes("bloom") ||
                lower.includes("hyper") ||
                lower.includes("burgeon")
              ? "#b3e36c"
              : lower.includes("shatter")
                ? "#f0c95e"
                : lower.includes("aggra") || lower.includes("spread")
                  ? "#8ee6a0"
                  : "#ffffff";
  return (
    <span
      className="inline-flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        background: `${color}22`,
        boxShadow: `inset 0 0 0 1px ${color}66`,
        color,
      }}
      title={reaction}
    >
      <span style={{ fontSize: size * 0.55, lineHeight: 1 }}>✧</span>
    </span>
  );
}
