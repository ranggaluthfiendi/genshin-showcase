"use client";

import { useEffect, useState } from "react";

type Latest = {
  version: string;
  patch: string;
};

let cached: Promise<Latest | null> | null = null;

function fetchLatest(): Promise<Latest | null> {
  if (!cached) {
    cached = fetch("/api/genshin/latest")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return cached;
}

export default function VersionBadge() {
  const [patch, setPatch] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchLatest().then((d) => {
      if (!active || !d) return;
      setPatch(d.patch);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!patch) return null;

  return (
    <span
      className="shrink-0 ml-1 md:ml-2 flex items-center gap-1.5 px-2.5 py-1.5 border border-genshin-border text-[10px] tracking-widest uppercase text-genshin-accent bg-genshin-accent-soft/40 animate-glow-pulse"
      title={`Live game version ${patch}`}
    >
      <span className="w-1.5 h-1.5 rotate-45 bg-genshin-gold inline-block" />
      v{patch}
    </span>
  );
}
