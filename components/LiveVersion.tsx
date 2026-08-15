"use client";

import { useEffect, useState } from "react";

type Latest = { version: string; patch: string };

let cached: Promise<Latest | null> | null = null;

function fetchLatest(): Promise<Latest | null> {
  if (!cached) {
    cached = fetch("/api/genshin/latest")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return cached;
}

export default function LiveVersion({
  className = "",
  prefix = "version ",
  fallback = "6.7",
}: {
  className?: string;
  prefix?: string;
  fallback?: string;
}) {
  const [text, setText] = useState<string>(`${prefix}${fallback}`);

  useEffect(() => {
    let active = true;
    fetchLatest().then((d) => {
      if (!active || !d) return;
      setText(`${prefix}${d.patch}`);
    });
    return () => {
      active = false;
    };
  }, [prefix, fallback]);

  return <span className={className}>{text}</span>;
}
