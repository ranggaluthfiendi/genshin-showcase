import { unstable_cache } from "next/cache";

export type ArtifactRaw = {
  id: number;
  name: string;
  rarityList: number[];
  effect2Pc: string;
  effect4Pc: string;
  images?: {
    goblet?: string;
    circlet?: string;
    flower?: string;
    plume?: string;
    sands?: string;
    filename_goblet?: string;
    filename_circlet?: string;
    filename_flower?: string;
    filename_plume?: string;
    filename_sands?: string;
  };
};

export type ArtifactEntry = {
  id: string;
  name: string;
  rarity: number;
  icon: string;
  iconFlower: string;
  iconPlume: string;
  iconSands: string;
  iconGoblet: string;
  iconCirclet: string;
  effect2Pc: string;
  effect4Pc: string;
  /* version-aware data pipeline metadata */
  /** Lunaris setId for this artifact (10001..15048 in 7.0.50). */
  lunarisId?: string;
  /** Whether a data provider shipped the set's effect text (false = the
      effect text is not available anywhere structured yet). */
  effectTextAvailable: boolean;
  /** True when the set is in the current data version but its effect text
      still needs manual review / a new provider. */
  needsEffectText?: boolean;
};

const GDB_ARTIFACTS =
  "https://genshin-db-api.vercel.app/api/v5/artifacts?query=names&matchCategories=true&matchNames=false&queryLanguages=english&verboseCategories=true";

const LUNARIS_API = "https://api.lunaris.moe/data";

const ENKA = "https://enka.network/ui";

export const kebab = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const QUALITY_RARITY: Record<string, number> = {
  QUALITY_ORANGE: 5,
  QUALITY_PURPLE: 4,
  QUALITY_BLUE: 3,
  QUALITY_GREEN: 2,
};

/** Lunaris set index for the current game version — authoritative for the
 *  artifact roster (incl. sets genshin-db has not shipped yet), but carries
 *  NO effect text. Used to version-stamp every artifact and to surface the
 *  newest sets (e.g. Scarlet Proof, Heart of the Furnace in 7.0.50) that
 *  otherwise have no structured effect data anywhere. */
async function fetchLunarisArtifactIndex() {
  const versionRes = await fetch(`${LUNARIS_API}/version.json`);
  if (!versionRes.ok) throw new Error(`lunaris version ${versionRes.status}`);
  const version = (await versionRes.json()) as { version: string };
  const listRes = await fetch(`${LUNARIS_API}/${version.version}/artifactlist.json`);
  if (!listRes.ok) throw new Error(`lunaris artifactlist ${listRes.status}`);
  const list = (await listRes.json()) as Record<
    string,
    { enName: string; qualityType: string; setIcon: string }
  >;
  const sets: { id: string; name: string; rarity: number; icon: string }[] = [];
  for (const [setId, set] of Object.entries(list)) {
    sets.push({
      id: setId,
      name: set.enName,
      rarity: QUALITY_RARITY[set.qualityType] ?? 5,
      icon: `${ENKA}/${set.setIcon}.png`,
    });
  }
  return { version: version.version, sets };
}

export const getArtifactData = unstable_cache(
  async () => {
    try {
      const [gdbRes, lunaris] = await Promise.all([
        fetch(GDB_ARTIFACTS, { next: { revalidate: 86400 } }),
        fetchLunarisArtifactIndex(),
      ]);
      if (!gdbRes.ok) throw new Error(`genshin-db artifacts ${gdbRes.status}`);
      const list: ArtifactRaw[] = await gdbRes.json();

      const lunarisByName = new Map<string, (typeof lunaris.sets)[number]>();
      for (const s of lunaris.sets) lunarisByName.set(kebab(s.name), s);

      const artifacts: ArtifactEntry[] = list.map((a) => {
        const flower = a.images?.filename_flower
          ? `${ENKA}/${a.images.filename_flower}.png`
          : "";
        const plume = a.images?.filename_plume
          ? `${ENKA}/${a.images.filename_plume}.png`
          : "";
        const sands = a.images?.filename_sands
          ? `${ENKA}/${a.images.filename_sands}.png`
          : "";
        const goblet = a.images?.filename_goblet
          ? `${ENKA}/${a.images.filename_goblet}.png`
          : "";
        const circlet = a.images?.filename_circlet
          ? `${ENKA}/${a.images.filename_circlet}.png`
          : "";
        const lunarisSet = lunarisByName.get(kebab(a.name));
        const effectTextAvailable = !!(a.effect2Pc || a.effect4Pc);
        return {
          id: kebab(a.name),
          name: a.name,
          rarity: Math.max(...(a.rarityList?.length ? a.rarityList : [5])),
          icon: goblet || lunarisSet?.icon || "",
          iconFlower: flower,
          iconPlume: plume,
          iconSands: sands,
          iconGoblet: goblet,
          iconCirclet: circlet,
          effect2Pc: a.effect2Pc ?? "",
          effect4Pc: a.effect4Pc ?? "",
          lunarisId: lunarisSet?.id,
          effectTextAvailable,
          needsEffectText: !effectTextAvailable,
        };
      });

      /* Lunaris-only sets — current version has them, no provider ships their
         effect text yet. Honest flags instead of fabricated numbers. */
      const gdbNames = new Set(artifacts.map((a) => kebab(a.name)));
      for (const s of lunaris.sets) {
        if (gdbNames.has(kebab(s.name))) continue;
        artifacts.push({
          id: kebab(s.name),
          name: s.name,
          rarity: s.rarity,
          icon: s.icon,
          iconFlower: "",
          iconPlume: "",
          iconSands: "",
          iconGoblet: "",
          iconCirclet: "",
          effect2Pc: "",
          effect4Pc: "",
          lunarisId: s.id,
          effectTextAvailable: false,
          needsEffectText: true,
        });
      }

      artifacts.sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name));
      return { data: artifacts, error: null, version: lunaris.version, lunarisCount: lunaris.sets.length };
    } catch (err) {
      return {
        data: [],
        error: err instanceof Error ? err.message : "Unknown error",
        version: "",
        lunarisCount: 0,
      };
    }
  },
  ["genshin-artifacts-lunaris-v2"],
  { revalidate: 86400 }
);