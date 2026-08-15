"use client";

import { useMemo, useState } from "react";
import { Chip, XIcon, ElementIcon } from "@/components/damage/ui";
import { PickerModal } from "@/components/damage/PickerModal";
import { getRarityTheme } from "@/lib/rarity";
import { useLanguage } from "@/components/LanguageProvider";

type PickerCharacter = {
  id: string;
  name: string;
  vision: string;
  nation: string;
  rarity: number;
  icon: string;
};

export function CharacterPicker({
  label,
  value,
  characters,
  elementIcons,
  onSelect,
  accent,
  placeholder,
  allowClear,
}: {
  label: string;
  value: string;
  characters: PickerCharacter[];
  /** element name -> icon URL/data-URI (from /api/elements). */
  elementIcons?: Record<string, string>;
  onSelect: (id: string) => void;
  accent: string;
  placeholder: string;
  allowClear?: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [elementFilter, setElementFilter] = useState("All");
  const [nationFilter, setNationFilter] = useState("All");
  const [rarityFilter, setRarityFilter] = useState(0);
  const [query, setQuery] = useState("");

  const selected = characters.find((c) => c.id === value);
  const selectedRarity = selected ? getRarityTheme(selected.rarity) : null;

  const { elements, nations, rarities } = useMemo(() => {
    const el = [...new Set(characters.map((c) => c.vision).filter(Boolean))].sort();
    const na = [...new Set(characters.map((c) => c.nation).filter(Boolean))].sort();
    const ra = [...new Set(characters.map((c) => c.rarity).filter(Boolean))].sort((a, b) => b - a);
    return { elements: el, nations: na, rarities: ra };
  }, [characters]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return characters
      .filter(
        (c) =>
          (elementFilter === "All" || c.vision === elementFilter) &&
          (nationFilter === "All" || c.nation === nationFilter) &&
          (rarityFilter === 0 || c.rarity === rarityFilter) &&
          (!q || c.name.toLowerCase().includes(q))
      )
      .sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name));
  }, [characters, elementFilter, nationFilter, rarityFilter, query]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="genshin-frame block w-full bg-theme-bg-secondary/60 p-3.5 sm:p-4 text-left transition hover:shadow-[0_0_0_1px_var(--genshin-gold)] cursor-pointer rounded-xl border border-theme-border/70"
      >
        <span className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-muted font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
            {label}
          </span>
          <span className="text-[10px] text-theme-text-muted font-semibold bg-theme-bg/60 px-1.5 py-0.5 rounded border border-theme-border/40">
            Select ▾
          </span>
        </span>
        {selected && selectedRarity ? (
          <span className="flex items-center gap-3">
            {selected.icon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selected.icon}
                alt=""
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg object-cover shrink-0 bg-theme-bg-secondary ring-2 p-0.5"
                style={{
                  borderColor: selectedRarity.color,
                  backgroundColor: selectedRarity.bg,
                }}
                loading="lazy"
              />
            ) : (
              <span
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center font-bold text-base shrink-0 bg-theme-bg-secondary border"
                style={{ borderColor: selectedRarity.color, color: selectedRarity.color }}
              >
                {selected.name[0]}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 flex-wrap">
                <span className="block text-sm sm:text-base font-bold text-theme-text break-words leading-tight" style={{ color: selectedRarity.text }}>
                  {selected.name}
                </span>
                <span
                  className="text-[9px] font-bold px-1.5 py-0.2 rounded border shrink-0"
                  style={{
                    color: selectedRarity.color,
                    borderColor: selectedRarity.border,
                    backgroundColor: selectedRarity.badgeBg,
                  }}
                >
                  {selectedRarity.name}
                </span>
              </span>
              <span className="block text-[10px] text-theme-text-muted flex items-center gap-1.5 flex-wrap mt-1">
                <ElementIcon
                  element={selected.vision}
                  icon={elementIcons?.[selected.vision]}
                  size={14}
                />
                <span className="font-semibold" style={{ color: selectedRarity.color }}>{selected.vision}</span>
                {selected.nation ? (
                  <>
                    <span className="opacity-40">·</span>
                    <span>{selected.nation}</span>
                  </>
                ) : null}
              </span>
            </span>
          </span>
        ) : (
          <div className="flex items-center gap-3 py-1">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg border border-dashed border-theme-border flex items-center justify-center text-theme-text-muted">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-theme-text-muted/60">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <span className="block text-xs sm:text-sm text-theme-text-muted italic">{placeholder}</span>
          </div>
        )}
      </button>

      <PickerModal
        open={open}
        title={label}
        accent={accent}
        onClose={() => setOpen(false)}
        search={
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("common.search")}
            className="w-full bg-transparent border border-theme-border px-3 py-2 text-sm text-theme-text outline-none focus:border-genshin-accent rounded"
          />
        }
        filters={
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.2em] uppercase text-theme-text-muted mr-1">
                Rarity
              </span>
              <Chip active={rarityFilter === 0} onClick={() => setRarityFilter(0)}>
                All
              </Chip>
              {rarities.map((r) => {
                const rt = getRarityTheme(r);
                return (
                  <Chip
                    key={r}
                    active={rarityFilter === r}
                    onClick={() => setRarityFilter(r)}
                  >
                    <span style={{ color: rt.color }}>{rt.name}</span>
                  </Chip>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.2em] uppercase text-theme-text-muted mr-1">
                Element
              </span>
              <Chip active={elementFilter === "All"} onClick={() => setElementFilter("All")}>
                All
              </Chip>
              {elements.map((el) => (
                <Chip
                  key={el}
                  active={elementFilter === el}
                  onClick={() => setElementFilter(el)}
                >
                  <ElementIcon element={el} icon={elementIcons?.[el]} size={13} className="inline mr-1" />
                  {el}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.2em] uppercase text-theme-text-muted mr-1">
                Region
              </span>
              <Chip active={nationFilter === "All"} onClick={() => setNationFilter("All")}>
                All
              </Chip>
              {nations.map((n) => (
                <Chip
                  key={n}
                  active={nationFilter === n}
                  onClick={() => setNationFilter(n)}
                >
                  {n}
                </Chip>
              ))}
            </div>
          </>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {filtered.map((c) => {
            const rTheme = getRarityTheme(c.rarity);
            const isSel = c.id === value;
            return (
              <button
                key={c.id}
                onClick={() => {
                  onSelect(c.id);
                  setOpen(false);
                }}
                title={`${c.name} · ${rTheme.name} · ${c.vision}`}
                className={`flex items-center gap-2.5 border px-2.5 py-2 text-left transition cursor-pointer rounded ${
                  isSel
                    ? "border-genshin-accent bg-genshin-accent-soft/25 text-theme-text"
                    : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
                }`}
                style={isSel ? { borderColor: rTheme.color, backgroundColor: rTheme.cardBg } : {}}
              >
                {c.icon && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.icon}
                    alt=""
                    className="w-9 h-9 rounded-full object-cover shrink-0 bg-theme-bg-secondary ring-1"
                    style={{ borderColor: rTheme.color }}
                    loading="lazy"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold break-words leading-snug" style={{ color: isSel ? rTheme.text : undefined }}>
                    {c.name}
                  </span>
                  <span className="block text-[9px] text-theme-text-muted flex items-center gap-1 flex-wrap mt-0.5">
                    <ElementIcon element={c.vision} icon={elementIcons?.[c.vision]} size={12} />
                    <span style={{ color: rTheme.color }} className="font-bold">{rTheme.name}</span> · {c.vision}
                  </span>
                </span>
              </button>
            );
          })}
          {allowClear && (
            <button
              onClick={() => {
                onSelect("");
                setOpen(false);
              }}
              className="flex items-center justify-center gap-2 border border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover px-2.5 py-2 text-[10px] tracking-widest uppercase cursor-pointer rounded"
            >
              <XIcon /> {t("common.clear")}
            </button>
          )}
        </div>
        {filtered.length === 0 && (
          <p className="text-sm text-theme-text-muted mt-2">{t("common.noData")}</p>
        )}
      </PickerModal>
    </>
  );
}
