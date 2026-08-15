"use client";

import { useState, type ReactNode } from "react";

/** Food/dish icon with a loading skeleton and graceful fallback chain:
    Project Amber (gi.yatta.moe) -> enka.network UI -> placeholder. */
export function FoodIcon({
  src,
  alt,
  className,
  fallback,
}: {
  src?: string | null;
  alt?: string;
  className?: string;
  fallback?: ReactNode;
}) {
  const [stage, setStage] = useState(0);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        className={`flex items-center justify-center overflow-hidden rounded-md bg-theme-bg-secondary ring-1 ring-theme-border text-theme-text-muted ${className ?? ""}`}
      >
        {fallback ?? "★"}
      </span>
    );
  }

  return (
    <span
      className={`relative block overflow-hidden rounded-md bg-theme-bg-secondary ${className ?? ""}`}
    >
      {stage === 0 && (
        <span className="absolute inset-0 animate-pulse bg-theme-bg-secondary/80" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt ?? ""}
        loading="lazy"
        onLoad={() => setStage(1)}
        onError={(e) => {
          const t = e.currentTarget;
          if (t.src.includes("gi.yatta.moe")) {
            /* yatta paths are /assets/UI/<file>.png, enka is /UI/<file>.png */
            t.src = "https://enka.network/ui/" + t.src.split("/").pop();
          } else {
            setFailed(true);
          }
        }}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity ${
          stage === 0 ? "opacity-0" : "opacity-100"
        }`}
      />
    </span>
  );
}
