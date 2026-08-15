"use client";

import React, { useState, type ReactNode } from "react";

interface CollapsibleSectionProps {
  /** Section title shown in the header */
  title: string;
  /** Summary content displayed when collapsed (keeps key info visible) */
  summary?: ReactNode;
  /** Default expanded state — true = open by default */
  defaultOpen?: boolean;
  /** Controlled open state */
  isOpen?: boolean;
  /** Callback when open state changes */
  onToggle?: (nextOpen: boolean) => void;
  /** Section children — hidden (not unmounted) when collapsed */
  children: ReactNode;
  /** Accent color for the header */
  accent?: string;
  /** Optional CSS class on the outer wrapper */
  className?: string;
}

/**
 * Collapsible section wrapper. Children are hidden via CSS `display:none`
 * (not unmounted) so React state inside is preserved across collapse/expand.
 * All sections default to OPEN.
 */
export function CollapsibleSection({
  title,
  summary,
  defaultOpen = true,
  isOpen,
  onToggle,
  children,
  accent,
  className = "",
}: CollapsibleSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = isOpen !== undefined ? isOpen : internalOpen;

  const handleToggle = () => {
    const next = !open;
    if (isOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleToggle}
        className="flex w-full items-center justify-between gap-2 py-2 cursor-pointer group"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span
            className="text-[10px] font-bold tracking-[0.2em] uppercase transition-colors"
            style={{ color: accent ?? "var(--theme-text-secondary)" }}
          >
            {title}
          </span>
          {!open && summary && (
            <span className="text-[10px] text-theme-text-muted break-words leading-tight">
              {summary}
            </span>
          )}
        </span>
        <span className="shrink-0 w-5 h-5 flex items-center justify-center text-[10px] text-theme-text-muted group-hover:text-theme-text transition-colors border border-theme-border-light rounded">
          {open ? "▴" : "▾"}
        </span>
      </button>
      {/* Use display:none to hide — children stay mounted, state is preserved */}
      <div style={{ display: open ? "block" : "none" }}>{children}</div>
    </div>
  );
}
