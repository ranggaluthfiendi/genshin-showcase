"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "@/components/damage/ui";

export function PickerModal({
  open,
  title,
  accent,
  search,
  filters,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  accent: string;
  search?: ReactNode;
  filters?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: "rgba(4, 8, 18, 0.82)" }}
      onClick={onClose}
    >
      <div
        className="genshin-frame relative w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden bg-theme-bg animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className="absolute inset-x-0 top-0 h-0.5"
          style={{ backgroundColor: accent }}
        />
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-theme-border">
          <h3
            className="flex items-center gap-3 text-xs md:text-sm tracking-[0.25em] uppercase text-theme-text"
            style={{ color: accent }}
          >
            <span className="w-2 h-2 rounded-full animate-twinkle" style={{ backgroundColor: accent }} />
            {title}
          </h3>
          <button
            onClick={onClose}
            className="text-theme-text-muted hover:text-theme-text transition cursor-pointer shrink-0 p-1"
            aria-label="Close"
          >
            <XIcon />
          </button>
        </div>

        {(search || filters) && (
          <div className="px-4 sm:px-6 pt-3 pb-2 space-y-3 border-b border-theme-border-light">
            {search}
            {filters}
          </div>
        )}

        <div className="overflow-y-auto px-4 sm:px-6 py-4 flex-1">{children}</div>

        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-t border-theme-border text-[10px] tracking-[0.2em] uppercase text-theme-text-muted bg-theme-bg-secondary/40">
          Click to select — close with the X or click outside
        </div>
      </div>
    </div>,
    document.body
  );
}
