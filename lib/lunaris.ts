export type LunarisVersion = {
  version: string;
  versions: string[];
};

export type LunarisChar = {
  id: string;
  name: string;
  vision: string;
  weapon: string;
  rarity: number;
  portrait: string;
  icon: string;
  special: boolean;
};

export type CharStats = {
  hp: number;
  atk: number;
  def: number;
  /** Ascension stat name (e.g. "CRIT Rate%") and value at max ascension. */
  statName: string;
  statValue: number;
};

export type LunarisWeapon = {
  id: string;
  name: string;
  rarity: number;
  type: string;
  icon: string;
  /** Base ATK at max ascension (Lv90). */
  baseAtk: number;
  /** Secondary stat at max ascension, e.g. "CRIT DMG%": 66.2. */
  statName: string;
  statValue: number;
};

const API = "https://api.lunaris.moe/data";
const ASSETS = `${API}/assets`;

/**
 * Public, free data API behind lunaris.moe (Project Amber's successor —
 * a fan-run Genshin database by Kuroo). Data is versioned per in-game
 * build, so pulling the current version's charlist/weaponlist always stays
 * in sync with the live game — no manual roster editing required.
 *
 *   version.json            → { version: "6.7.54.2", versions: [...] }
 *   data/{version}/charlist.json    → characters (enName, element, rarity, asset names)
 *   data/{version}/weaponlist.json  → weapons (enName, rarity, asset names)
 *   data/assets/gachaimg/{..}.webp  → character gacha portraits (incl. beta/upcoming)
 *   data/assets/avataricon/{..}.webp → character icons
 */

const kebab = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

function rarityFrom(quality: string | null | undefined): number {
  switch (quality) {
    case "QUALITY_ORANGE":
    case "QUALITY_ORANGE_SP":
      return 5;
    case "QUALITY_PURPLE":
    case "QUALITY_PURPLE_SP":
      return 4;
    case "QUALITY_BLUE":
      return 3;
    case "QUALITY_GREEN":
      return 2;
    default:
      return 4;
  }
}

function weaponTypePretty(t: string | null | undefined): string {
  switch (t) {
    case "WEAPON_SWORD_ONE_HAND":
      return "Sword";
    case "WEAPON_CLAYMORE":
      return "Claymore";
    case "WEAPON_POLE":
    case "WEAPON_POLEARM":
      return "Polearm";
    case "WEAPON_BOW":
      return "Bow";
    case "WEAPON_CATALYST":
      return "Catalyst";
    default:
      return (t ?? "").replace("WEAPON_", "").toLowerCase();
  }
}

export const portraitUrl = (gachaImg: string) =>
  `${ASSETS}/gachaimg/${gachaImg}.webp`;

export const iconUrl = (cardImg: string) =>
  `${ASSETS}/avataricon/${cardImg.replace("Gacha_", "")}.webp`;

export const weaponIconUrl = (weaponIcon: string) =>
  `${ASSETS}/weaponicon/${weaponIcon}.webp`;

export async function fetchLunarisVersion(): Promise<LunarisVersion> {
  const res = await fetch(`${API}/version.json`, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error("Failed to fetch lunaris version");
  return res.json();
}

export function patchOfVersion(version: string): string {
  const [major, minor] = version.split(".");
  return `${major}.${minor}`;
}

/** The ascensionStats object (ATK/HP/DEF at Lv90 + one ascension stat). */
type AscensionStats = Record<string, number>;

function parseStats(raw: AscensionStats | undefined): CharStats {
  const stats: CharStats = { hp: 0, atk: 0, def: 0, statName: "", statValue: 0 };
  if (!raw) return stats;
  for (const [key, value] of Object.entries(raw)) {
    const lower = key.toLowerCase();
    if (lower === "hp" || lower === "max hp") stats.hp = value;
    else if (lower === "atk" || lower === "attack") stats.atk = value;
    else if (lower === "def" || lower === "defense") stats.def = value;
    else if (!["atk%", "def%", "hp%"].includes(lower)) {
      stats.statName = key;
      stats.statValue = value;
    }
  }
  return stats;
}

export async function fetchLunarisCharList(
  version: string
): Promise<(LunarisChar & { stats: CharStats })[]> {
  const res = await fetch(`${API}/${version}/charlist.json`, {
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error("Failed to fetch lunaris charlist");
  const json: Record<string, Record<string, unknown>> = await res.json();

  return Object.entries(json)
    .filter(
      ([, v]) =>
        !String((v as Record<string, unknown>).CardImg ?? "").startsWith(
          "UI_Gacha_AvatarIcon_Player"
        )
    )
    .map(([, v]) => {
      const entry = v as Record<string, string> & {
        ascensionStats?: AscensionStats;
      };
      return {
        id: kebab(entry.enName ?? ""),
        name: entry.enName ?? "",
        vision: entry.element ?? "",
        weapon: weaponTypePretty(entry.weaponType),
        rarity: rarityFrom(entry.qualityType),
        portrait: portraitUrl(entry.GachaImg ?? ""),
        icon: iconUrl(entry.CardImg ?? ""),
        special: String(entry.qualityType ?? "").endsWith("_SP"),
        stats: parseStats(entry.ascensionStats),
      };
    });
}

export async function fetchLunarisWeaponList(
  version: string
): Promise<LunarisWeapon[]> {
  const res = await fetch(`${API}/${version}/weaponlist.json`, {
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error("Failed to fetch lunaris weaponlist");
  const json: Record<string, Record<string, unknown>> = await res.json();

  return Object.entries(json).map(([, raw]) => {
    const v = raw as Record<string, unknown> & {
      ascensionStats?: Record<string, number>;
    };
    const asc = v.ascensionStats ?? {};
    let baseAtk = 0;
    let statName = "";
    let statValue = 0;
    for (const [key, value] of Object.entries(asc)) {
      if (key.toLowerCase() === "atk" || key.toLowerCase() === "attack") {
        baseAtk = value;
      } else {
        statName = key;
        statValue = value;
      }
    }
    return {
      id: kebab(String(v.enName ?? "")),
      name: String(v.enName ?? ""),
      rarity: rarityFrom(String(v.qualityType ?? "")),
      type: weaponTypePretty(String(v.weaponType ?? "")),
      icon: weaponIconUrl(String(v.weaponIcon ?? "")),
      baseAtk,
      statName,
      statValue,
    };
  });
}
