"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CrosshairIcon } from "@/components/damage/ui";
import { PickerModal } from "@/components/damage/PickerModal";
import { bossIconUrl, type ShowcaseBoss } from "@/lib/damage";

const ENKA_FALLBACK = "https://enka.network/ui/";

function onIconError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  const src = img.getAttribute("src") ?? "";
  const tried = img.dataset.tried ?? "";
  /* yatta → enka once, then give up and hide the box (emoji shows instead) */
  if (src.includes("gi.yatta.moe") && !tried.includes("enka")) {
    const file = src.split("/").pop();
    img.dataset.tried = `${tried} enka`;
    img.src = file ? `${ENKA_FALLBACK}${file}` : src;
  } else {
    img.style.display = "none";
  }
}

const CUSTOM_DISPLAY = { name: "Custom Enemy", label: "Manual RES / level", icon: <CrosshairIcon /> };

export function BossPicker({
  value,
  bosses,
  onSelect,
  accent,
  allowCustom,
  onCustom,
}: {
  value: string;
  bosses: ShowcaseBoss[];
  onSelect: (id: string) => void;
  accent: string;
  /** Offer a manual "Custom Enemy" entry in the popup. */
  allowCustom?: boolean;
  /** Called when the Custom Enemy entry is chosen. */
  onCustom?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);

  const isCustom = value === "custom" && !!allowCustom;
  const selected = isCustom
    ? CUSTOM_DISPLAY
    : bosses.find((b) => b.id === value);

  /* When the popup opens, keep the current pick visible in view. */
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const el =
        gridRef.current?.querySelector<HTMLElement>("[data-selected='true']");
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);
    return () => clearTimeout(t);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bosses.filter(
      (b) =>
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.label.toLowerCase().includes(q) ||
        b.icon.includes(q)
    );
  }, [bosses, query]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="genshin-frame block w-full bg-theme-bg-secondary/50 p-4 text-left transition hover:shadow-[0_0_0_1px_var(--genshin-gold)] cursor-pointer"
      >
        <span className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-muted">
            Showcase Target
          </span>
          <span className="text-[10px] text-theme-text-muted">▾</span>
        </span>
        {selected ? (
          <span className="flex items-center gap-3">
            {selected && "iconFile" in selected ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={bossIconUrl(String(selected.iconFile))}
                alt=""
                onError={onIconError}
                className="w-10 h-10 rounded-md object-cover shrink-0 bg-theme-bg-secondary ring-1 ring-theme-border-hover"
                loading="lazy"
              />
            ) : (
              <span
                className="w-10 h-10 rounded-md flex items-center justify-center bg-theme-bg-secondary ring-1 ring-theme-border-hover shrink-0"
                aria-hidden
              >
                {selected.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span
                className="block text-sm font-bold break-words leading-tight"
                style={{ color: accent }}
              >
                {selected.name}
              </span>
              <span className="block text-[10px] text-theme-text-muted break-words leading-tight mt-0.5">
                {selected.label}
              </span>
            </span>
          </span>
        ) : (
          <span className="block text-sm text-theme-text-muted">
            Pick an enemy…
          </span>
        )}
      </button>

      <PickerModal
        open={open}
        title="Showcase Target · Enemy"
        accent={accent}
        onClose={() => setOpen(false)}
        search={
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search enemy…"
            className="w-full bg-transparent border border-theme-border px-3 py-2 text-sm text-theme-text outline-none focus:border-genshin-accent"
          />
        }
      >
        <div
          ref={gridRef}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[60vh] overflow-y-auto pr-1"
        >
          {allowCustom && (
            <button
              type="button"
              onClick={() => {
                onCustom?.();
                setOpen(false);
              }}
              data-selected={isCustom}
              title="Manual elemental/phys RES and enemy level"
              className={`flex flex-col items-start gap-1.5 border px-2.5 py-2 text-left transition cursor-pointer ${
                value === "custom"
                  ? "border-genshin-accent bg-genshin-accent-soft/25 text-theme-text"
                  : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
              }`}
            >
              <span className="w-9 h-9 rounded-md flex items-center justify-center bg-transparent shrink-0">
                <CrosshairIcon />
              </span>
              <span className="min-w-0">
                <span className="block text-xs truncate">Custom Enemy</span>
                <span className="block text-[9px] text-theme-text-muted truncate">
                  Manual RES / level
                </span>
              </span>
            </button>
          )}
          {filtered.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                onSelect(b.id);
                setOpen(false);
              }}
              data-selected={b.id === value && !isCustom}
              title={`${b.name} · ${b.label}`}
              className={`flex flex-col items-start gap-1.5 border px-2.5 py-2 text-left transition cursor-pointer ${
                b.id === value && !isCustom
                  ? "border-genshin-accent bg-genshin-accent-soft/25 text-theme-text"
                  : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bossIconUrl(b.iconFile)}
                alt=""
                onError={onIconError}
                className="w-9 h-9 rounded-md object-cover shrink-0 bg-theme-bg-secondary"
                loading="lazy"
              />
              <span className="min-w-0">
                <span className="block text-xs truncate">{b.name}</span>
                <span className="block text-[9px] text-theme-text-muted truncate">
                  {b.label}
                </span>
              </span>
            </button>
          ))}
        </div>
        {filtered.length === 0 && !allowCustom && (
          <p className="text-sm text-theme-text-muted mt-2">No enemy matches.</p>
        )}
      </PickerModal>
    </>
  );
}