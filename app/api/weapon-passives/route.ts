import { NextResponse } from "next/server";
import { parseWeaponPassive, substitutePlaceholders } from "@/lib/effect-parser";
import type { Effect } from "@/lib/effects";

export type WeaponPassiveData = {
  weaponId: string;
  weaponName: string;
  weaponType: string;
  rarity: number;
  effectName: string;
  effectDescription: string;
  /** Flavor / lore text (weapon.description from genshin-db), separate from the passive. */
  lore: string;
  refinements: Record<string, { description: string; values: string[] }>;
  effects: Effect[];
  parseStatus: "success" | "partial" | "failed";
  error?: string;
};

const kebab = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

async function fetchWeaponDetails(name: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(
      `https://genshin-db-api.vercel.app/api/v5/weapons?query=${encodeURIComponent(name)}&matchCategories=true&queryLanguages=english&verboseCategories=true`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchAllWeaponNames(): Promise<string[]> {
  const res = await fetch(
    "https://genshin-db-api.vercel.app/api/v5/weapons?query=names&matchCategories=true&queryLanguages=english",
    { next: { revalidate: 86400 } }
  );
  if (!res.ok) throw new Error(`Failed to fetch weapon names: ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

async function processWeapon(name: string): Promise<WeaponPassiveData | null> {
  const data = await fetchWeaponDetails(name);
  if (!data) return null;

  const weaponId = kebab(String(data.name ?? name));
  const weaponName = String(data.name ?? name);
  const weaponType = String(data.weaponText ?? data.weaponType ?? "");
  const rarity = Number(data.rarity ?? 3);
  const effectName = String(data.effectName ?? "");

  const refinements: Record<string, { description: string; values: string[] }> = {};
  for (let r = 1; r <= 5; r++) {
    const rData = data[`r${r}`] as { description?: string; values?: string[] } | undefined;
    if (rData?.description) {
      refinements[`r${r}`] = {
        description: substitutePlaceholders(rData.description, rData.values ?? []),
        values: rData.values ?? [],
      };
    }
  }

  const effectDescription = refinements.r1?.description ?? "";
  const lore = String(data.description ?? data.descriptionRaw ?? "");

  let effects: Effect[] = [];
  let parseStatus: "success" | "partial" | "failed" = "success";

  try {
    if (effectName && Object.keys(refinements).length > 0) {
      effects = parseWeaponPassive(
        weaponId,
        weaponName,
        effectName,
        refinements
      );
      parseStatus = effects.length > 0 ? "success" : "partial";
    } else {
      parseStatus = "failed";
    }
  } catch {
    parseStatus = "failed";
    effects = [];
  }

  return {
    weaponId,
    weaponName,
    weaponType,
    rarity,
    effectName,
    effectDescription,
    lore,
    refinements,
    effects,
    parseStatus,
  };
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  });

  await Promise.all(workers);
  return results;
}

export async function GET() {
  try {
    const weaponNames = await fetchAllWeaponNames();

    const weaponData = await mapLimit(weaponNames, 10, processWeapon);

    const validWeapons = weaponData.filter((w): w is WeaponPassiveData => w !== null);

    const byId: Record<string, WeaponPassiveData> = {};
    for (const w of validWeapons) {
      byId[w.weaponId] = w;
    }

    const stats = {
      total: validWeapons.length,
      withPassive: validWeapons.filter(w => w.effectName).length,
      parsed: validWeapons.filter(w => w.parseStatus === "success").length,
      partial: validWeapons.filter(w => w.parseStatus === "partial").length,
      failed: validWeapons.filter(w => w.parseStatus === "failed").length,
      totalEffects: validWeapons.reduce((sum, w) => sum + w.effects.length, 0),
    };

    return NextResponse.json({
      data: byId,
      list: validWeapons,
      stats,
      fetchedAt: new Date().toISOString(),
      source: "genshin-db API (auto weapon passive parser)",
    });
  } catch (err) {
    return NextResponse.json(
      {
        data: {},
        list: [],
        stats: { total: 0, withPassive: 0, parsed: 0, partial: 0, failed: 0, totalEffects: 0 },
        error: err instanceof Error ? err.message : "Unknown error",
        fetchedAt: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
