"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export type DropdownOption = {
  value: string;
  label: string;
  hint?: string;
};

type DropdownProps = {
  label: string;
  options: DropdownOption[];
  value: string;
  onChange: (v: string) => void;
  className?: string;
  minWidth?: number;
  align?: "left" | "right";
};

type Pos = { top: number; left: number; width: number };

const MARGIN = 8;

export default function Dropdown({
  label,
  options,
  value,
  onChange,
  className,
  minWidth = 170,
  align = "left",
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const current = options.find((o) => o.value === value);

  // Position under the trigger (portal escapes every ancestor stacking context,
  // so the list can never be buried under sibling sections again).
  useLayoutEffect(() => {
    if (!open) return;
    const btn = triggerRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const width = Math.max(r.width, minWidth);
    let left = align === "right" ? r.right - width : r.left;
    left = Math.min(Math.max(left, MARGIN), window.innerWidth - width - MARGIN);
    setPos({ top: r.bottom + 6, left, width });
  }, [open, minWidth, align]);

  // Flip upward when there is not enough room below the trigger.
  useLayoutEffect(() => {
    if (!open || !pos || !listRef.current) return;
    const h = listRef.current.getBoundingClientRect().height;
    if (pos.top + h > window.innerHeight - MARGIN) {
      setPos({ ...pos, top: Math.max(MARGIN, pos.top - h - 12) });
    }
  }, [open, pos]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (listRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const toggle = useCallback(() => setOpen((o) => !o), []);

  return (
    <div className={className ?? ""}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex items-center gap-3 px-4 py-2.5 text-xs md:text-sm tracking-wider border transition-all duration-300 cursor-pointer justify-between ${
          open
            ? "border-genshin-accent text-theme-text shadow-genshin-gold/20"
            : "border-theme-border text-theme-text-secondary hover:border-theme-border-hover hover:text-theme-text"
        }`}
        style={{ minWidth }}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted">
            {label}:
          </span>
          <span className="text-theme-text truncate">
            {current?.label ?? "All"}
          </span>
        </span>
        <Chevron open={open} />
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={listRef}
            role="listbox"
            className="genshin-frame genshin-scroll fixed z-[80] max-h-80 overflow-y-auto bg-theme-bg/95 backdrop-blur-md animate-scale-in py-1 shadow-2xl shadow-black/50"
            style={{ top: pos.top, left: pos.left, width: pos.width }}
          >
            {options.map((o) => {
              const selected = o.value === value;
              return (
                <li key={o.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-xs md:text-sm tracking-wider text-left transition cursor-pointer ${
                      selected
                        ? "bg-genshin-accent-soft text-genshin-accent"
                        : "text-theme-text-secondary hover:bg-theme-hover hover:text-theme-text"
                    }`}
                  >
                    <span className="flex flex-col min-w-0">
                      <span className="truncate">{o.label}</span>
                      {o.hint && (
                        <span className="text-[10px] text-theme-text-muted truncate">
                          {o.hint}
                        </span>
                      )}
                    </span>
                    {selected && <Check />}
                  </button>
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180 text-genshin-accent" : ""}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function Check() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-genshin-accent"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
