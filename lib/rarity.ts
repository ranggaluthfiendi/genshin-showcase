/**
 * Centralized Rarity System for Genshin Showcase
 * Defines unified colors, backgrounds, borders, badges, glows, and star labels
 * for all game entities: Characters, Weapons, Artifacts, Materials, and Wish Items.
 */

export type RarityLevel = 1 | 2 | 3 | 4 | 5;

export interface RarityTheme {
  rarity: RarityLevel;
  name: string;
  stars: string;
  color: string;
  bg: string;
  border: string;
  text: string;
  glow: string;
  badgeBg: string;
  badgeBorder: string;
  cardBg: string;
  cardBorder: string;
  tagClass: string;
}

export const RARITY_THEMES: Record<RarityLevel, RarityTheme> = {
  5: {
    rarity: 5,
    name: "5-Star",
    stars: "★★★★★",
    color: "#e6ac00", // gold
    bg: "rgba(230, 172, 0, 0.12)",
    border: "rgba(230, 172, 0, 0.45)",
    text: "#f3c23d",
    glow: "0 0 14px rgba(230, 172, 0, 0.35)",
    badgeBg: "rgba(230, 172, 0, 0.18)",
    badgeBorder: "rgba(230, 172, 0, 0.5)",
    cardBg: "rgba(230, 172, 0, 0.06)",
    cardBorder: "rgba(230, 172, 0, 0.3)",
    tagClass: "text-[#f3c23d] border-[#e6ac00]/50 bg-[#e6ac00]/15",
  },
  4: {
    rarity: 4,
    name: "4-Star",
    stars: "★★★★",
    color: "#a356db", // purple
    bg: "rgba(163, 86, 219, 0.12)",
    border: "rgba(163, 86, 219, 0.45)",
    text: "#b870f0",
    glow: "0 0 14px rgba(163, 86, 219, 0.35)",
    badgeBg: "rgba(163, 86, 219, 0.18)",
    badgeBorder: "rgba(163, 86, 219, 0.5)",
    cardBg: "rgba(163, 86, 219, 0.06)",
    cardBorder: "rgba(163, 86, 219, 0.3)",
    tagClass: "text-[#b870f0] border-[#a356db]/50 bg-[#a356db]/15",
  },
  3: {
    rarity: 3,
    name: "3-Star",
    stars: "★★★",
    color: "#4682b4", // blue
    bg: "rgba(70, 130, 180, 0.12)",
    border: "rgba(70, 130, 180, 0.45)",
    text: "#5ca0d3",
    glow: "0 0 12px rgba(70, 130, 180, 0.3)",
    badgeBg: "rgba(70, 130, 180, 0.18)",
    badgeBorder: "rgba(70, 130, 180, 0.5)",
    cardBg: "rgba(70, 130, 180, 0.06)",
    cardBorder: "rgba(70, 130, 180, 0.3)",
    tagClass: "text-[#5ca0d3] border-[#4682b4]/50 bg-[#4682b4]/15",
  },
  2: {
    rarity: 2,
    name: "2-Star",
    stars: "★★",
    color: "#2e8b57", // green
    bg: "rgba(46, 139, 87, 0.12)",
    border: "rgba(46, 139, 87, 0.45)",
    text: "#48bb78",
    glow: "0 0 12px rgba(46, 139, 87, 0.3)",
    badgeBg: "rgba(46, 139, 87, 0.18)",
    badgeBorder: "rgba(46, 139, 87, 0.5)",
    cardBg: "rgba(46, 139, 87, 0.06)",
    cardBorder: "rgba(46, 139, 87, 0.3)",
    tagClass: "text-[#48bb78] border-[#2e8b57]/50 bg-[#2e8b57]/15",
  },
  1: {
    rarity: 1,
    name: "1-Star",
    stars: "★",
    color: "#718096", // gray / white
    bg: "rgba(113, 128, 150, 0.12)",
    border: "rgba(113, 128, 150, 0.45)",
    text: "#a0aec0",
    glow: "0 0 8px rgba(113, 128, 150, 0.2)",
    badgeBg: "rgba(113, 128, 150, 0.18)",
    badgeBorder: "rgba(113, 128, 150, 0.5)",
    cardBg: "rgba(113, 128, 150, 0.06)",
    cardBorder: "rgba(113, 128, 150, 0.3)",
    tagClass: "text-[#a0aec0] border-[#718096]/50 bg-[#718096]/15",
  },
};

/**
 * Get unified rarity styling tokens for any entity rarity.
 */
export function getRarityTheme(rarity?: number | null): RarityTheme {
  const r = Math.max(1, Math.min(5, Math.round(rarity ?? 5))) as RarityLevel;
  return RARITY_THEMES[r] ?? RARITY_THEMES[5];
}
