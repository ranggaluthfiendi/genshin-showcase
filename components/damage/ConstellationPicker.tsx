"use client";

import { useEffect, useState } from "react";

type ConstellationEntry = {
  level: number;
  name: string;
  description: string;
  icon: string;
};

export function ConstellationPicker({
  charName,
  cons,
  onChange,
  accent,
}: {
  charName: string;
  cons: boolean[];
  onChange: (cons: boolean[]) => void;
  accent: string;
}) {
  const [data, setData] = useState<ConstellationEntry[]>([]);
  const [error, setError] = useState("");
  const [loadedFor, setLoadedFor] = useState("");

  useEffect(() => {
    if (!charName) return;
    let active = true;
    fetch(`/api/constellations?char=${encodeURIComponent(charName)}`)
      .then((r) => r.json())
      .then((j) => {
        if (!active) return;
        if (j.error) {
          setError(j.error);
          setData([]);
          setLoadedFor(charName);
          return;
        }
        setData(j.constellations ?? []);
        setError("");
        setLoadedFor(charName);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "failed");
          setData([]);
          setLoadedFor(charName);
        }
      });
    return () => {
      active = false;
    };
  }, [charName]);

  const toggleCons = (level: number) => {
    // toggle an individual constellation (1-based). Higher cons stay
    // independent — you can own C6 but keep C3 off.
    const next = [...cons];
    next[level - 1] = !next[level - 1];
    onChange(next);
  };

  const allOn = cons.every(Boolean);
  const count = cons.filter(Boolean).length;

  /** Bold the buff-relevant parts of a constellation description so the
      payoff is easy to scan: numbers with %, "+N" bonuses, stack counts,
      and talent-level bumps. Strips Genshin <color=#> markup. */
  const summarize = (text: string): string => {
    const clean = text
      .replace(/<color=#[0-9a-fA-F]{6,8}>/g, "")
      .replace(/<\/color>/g, "")
      .replace(/\*\*([^*]+)\*\*/g, "$1");
    const esc = clean.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return esc.replace(
      /(\+\d+(?:\.\d+)?%?|\d+(?:\.\d+)?%\b|Level of [^,.;]*? by \d+|\d+ (?:more )?(?:seconds?|s)\b|\d+\.?\d*s\b|by \d+(?:\.\d+)?%?|gain \d+ [\w ]*?stacks?)/g,
      "<b class=\"text-theme-text\">$1</b>"
    );
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="block text-[10px] tracking-[0.2em] uppercase text-theme-text-muted">
          Constellations (toggleable)
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-theme-text-muted">
            C{count}
          </span>
          <button
            onClick={() => onChange(allOn ? cons.map(() => false) : cons.map(() => true))}
            className="px-2 py-0.5 text-[9px] tracking-widest uppercase border border-theme-border text-theme-text-muted hover:text-theme-text transition cursor-pointer"
          >
            {allOn ? "All off" : "All on"}
          </button>
        </div>
      </div>

      {!charName ? (
        <p className="text-[10px] text-theme-text-muted">
          Select a character to view constellations.
        </p>
      ) : loadedFor !== charName ? (
        <p className="text-[10px] text-theme-text-muted">
          {error ? `Constellation sync failed: ${error}` : "Loading constellation data…"}
        </p>
      ) : data.length === 0 ? (
        <p className="text-[10px] text-theme-text-muted">
          No constellation data found.
        </p>
      ) : (
        <div className="space-y-1.5">
          {data.map((c) => {
            const on = cons[c.level - 1] === true;
            return (
              <label
                key={c.level}
                className={`flex items-start gap-2.5 border px-2.5 py-2 cursor-pointer transition-colors ${
                  on
                    ? "border-genshin-accent bg-genshin-accent-soft/20"
                    : "border-theme-border-light hover:border-theme-border-hover"
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggleCons(c.level)}
                  className="mt-1 shrink-0 accent-[var(--genshin-gold)]"
                  aria-label={`C${c.level}`}
                />
                {c.icon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.icon}
                    alt=""
                    onError={(e) => {
                      const t = e.currentTarget;
                      if (t.src.includes("gi.yatta.moe"))
                        t.src = t.src.replace("gi.yatta.moe", "enka.network/ui");
                    }}
                    className="w-6 h-6 rounded-md object-cover shrink-0 bg-theme-bg-secondary"
                    loading="lazy"
                  />
                ) : (
                  <span
                    className="w-6 h-6 rounded-md flex items-center justify-center bg-theme-bg-secondary shrink-0 text-[10px]"
                    style={{ color: accent }}
                  >
                    C{c.level}
                  </span>
                )}
                <span className="min-w-0">
                  <span
                    className="block text-[10px] font-semibold tracking-widest uppercase"
                    style={{ color: on ? accent : "var(--theme-text)" }}
                  >
                    C{c.level} · {c.name}
                  </span>
                  <span
                    className="block text-[9px] text-theme-text-muted leading-snug mt-0.5"
                    dangerouslySetInnerHTML={{ __html: summarize(c.description) }}
                  />
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
