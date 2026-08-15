export type GenshinCharacter = {
  name: string;
  id: string;
  title: string;
  vision: string;
  weapon: string;
  nation: string;
  affiliation: string;
  rarity: number;
  release: string;
  birthday: string;
  description: string;
  portrait: string;
  icon: string;
  /** Base stats at Lv90 (from lunaris) — auto-fills damage calculators. */
  stats?: {
    hp: number;
    atk: number;
    def: number;
    statName: string;
    statValue: number;
  };
};

const ENKA_CDN = "https://enka.network/ui";

/**
 * Auto-updating metadata source: the genshin-db web API mirrors every patch
 * (usually 1-2 days after a game update). It returns the full English
 * character list with title, region, affiliation, rarity, release version,
 * description, birthday and — importantly — the exact Enka internal asset
 * names, so portraits/icons stream from the always-fresh enka.network CDN.
 */
const GDB_API =
  "https://genshin-db-api.vercel.app/api/v5/characters?query=names&matchCategories=true&verboseCategories=true&queryLanguages=english";

const enkaPortrait = (ui: string) => `${ENKA_CDN}/UI_Gacha_AvatarImg_${ui}.png`;
const enkaIcon = (ui: string) => `${ENKA_CDN}/UI_AvatarIcon_${ui}.png`;

type GenshinDbCharacter = {
  id: number;
  name: string;
  title?: string;
  description?: string;
  weaponText?: string;
  elementText?: string;
  affiliation?: string;
  region?: string;
  rarity?: number;
  version?: string;
  birthdaymmdd?: string;
  images?: {
    filename_icon?: string;
    filename_iconCard?: string;
    filename_gachaSplash?: string;
  };
};

/**
 * Traveler (Aether/Lumine) and test/NPC placeholders (Manekin) carry no real
 * roster metadata — they are dropped so they never pollute the character list.
 */
const EXCLUDED = new Set(["Aether", "Lumine", "Manekin", "Manekina"]);

/** "9/28" → "0000-09-28". Empty/placeholder birthdays become "". */
function toBirthday(mmdd: string | undefined): string {
  if (!mmdd) return "";
  const match = /^(\d{1,2})\/(\d{1,2})$/.exec(mmdd.trim());
  if (!match) return "";
  const month = match[1].padStart(2, "0");
  const day = match[2].padStart(2, "0");
  if (month === "00" || day === "00") return "";
  return `0000-${month}-${day}`;
}

export async function fetchAllCharacters(): Promise<GenshinCharacter[]> {
  const res = await fetch(GDB_API, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error("Failed to fetch genshin-db characters");
  const list: GenshinDbCharacter[] = await res.json();

  return list
    .filter((c) => !EXCLUDED.has(c.name))
    .map((c) => {
      const icon = c.images?.filename_icon ?? c.images?.filename_iconCard ?? c.name;
      const gacha = c.images?.filename_gachaSplash ?? icon;
      return {
        name: c.name,
        id: String(c.id),
        title: c.title ?? "",
        vision: c.elementText ?? "",
        weapon: c.weaponText ?? "",
        nation: c.region ?? "",
        affiliation: c.affiliation ?? "",
        rarity: c.rarity ?? 4,
        release: c.version ?? "",
        birthday: toBirthday(c.birthdaymmdd),
        description: c.description ?? "",
        portrait: enkaPortrait(gacha),
        icon: enkaIcon(icon),
      } satisfies GenshinCharacter;
    });
}
