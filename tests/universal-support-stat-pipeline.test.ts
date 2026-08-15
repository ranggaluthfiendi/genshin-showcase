import test from "node:test";
import assert from "node:assert/strict";
import { resolveCharacterStats, normalizeAscensionStatName } from "../lib/stat-engine";
import { memberBuffs, type TeamMember, type TeamMemberStats } from "../lib/team";
import { showcaseDamage } from "../lib/damage";

test("Universal Support Stat Pipeline: Database Resolution for Citlali", () => {
  // Citlali Lv90 with Starcaller's Watch R1
  const res = resolveCharacterStats({
    charId: "citlali",
    charName: "Citlali",
    weaponType: "Catalyst",
    vision: "Cryo",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "starcallers-watch",
      weaponName: "Starcaller's Watch",
      weaponType: "Catalyst",
      rarity: 5,
      level: 90,
      baseAtk: 542,
      secondaryStat: "critDmg",
      secondaryValue: 88.2,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: {
      additionalStats: {},
      buffs: [],
      debuffs: [],
      food: {},
    },
  });

  // Verify non-zero base stats from database
  assert.equal(res.charBaseHp, 12988, "Citlali Lv90 base HP is 12988");
  assert.ok(res.charBaseAtk > 310, "Citlali Lv90 base ATK is ~316.53");
  assert.equal(res.weaponBaseAtk, 542, "Starcaller's Watch Lv90 base ATK is 542");
  assert.ok(res.totalBaseAtk > 850, "Total base ATK > 850");
  assert.equal(res.resolvedStats.em, 115, "Citlali Lv90 ascension stat is 115 EM (rounded from 115.2)");
  assert.ok(res.resolvedStats.critDmg >= 138.2, "50 base + 88.2 weapon CDMG");
});

test("Support Custom Stat Override & Reactive Buff Scaling (Citlali C1: 200% EM -> Flat ATK)", () => {
  // Create support member with base stats from resolveCharacterStats
  const res = resolveCharacterStats({
    charId: "citlali",
    charName: "Citlali",
    weaponType: "Catalyst",
    vision: "Cryo",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "starcallers-watch",
      weaponName: "Starcaller's Watch",
      weaponType: "Catalyst",
      rarity: 5,
      level: 90,
      baseAtk: 542,
      secondaryStat: "critDmg",
      secondaryValue: 88.2,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: {
      additionalStats: {},
      buffs: [],
      debuffs: [],
      food: {},
    },
  });

  const baseCitlaliMember: TeamMember = {
    id: "citlali-1",
    charId: "citlali",
    charName: "Citlali",
    element: "Cryo",
    weaponType: "Catalyst",
    weaponId: "starcallers-watch",
    weaponName: "Starcaller's Watch",
    weaponBaseAtk: 542,
    refinement: 1,
    baseAtk: res.totalBaseAtk,
    cons: [true, true, false, false, false, false], // C2 (enables C1 & C2)
    pieces: ["", "", "", "", ""],
    artifacts: [],
    stats: res.resolvedStats as unknown as TeamMemberStats,
    enabled: {},
    buffs: [],
  };

  const buffsBase = memberBuffs(baseCitlaliMember);
  const c1BuffBase = buffsBase.find((b) => b.id === "citlali-c1");
  assert.ok(c1BuffBase, "Citlali C1 buff exists");
  // 115.2 EM * 2 = ~230 Flat ATK
  assert.equal(c1BuffBase.value.atkFlat, Math.round(115.2 * 2), "C1 buff grants 200% of EM as flat ATK (230)");

  // Now simulate user overriding EM by +200 in statRaws
  const resWithUserOverride = resolveCharacterStats({
    charId: "citlali",
    charName: "Citlali",
    weaponType: "Catalyst",
    vision: "Cryo",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "starcallers-watch",
      weaponName: "Starcaller's Watch",
      weaponType: "Catalyst",
      rarity: 5,
      level: 90,
      baseAtk: 542,
      secondaryStat: "critDmg",
      secondaryValue: 88.2,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: {
      additionalStats: { em: 200 },
      buffs: [],
      debuffs: [],
      food: {},
    },
  });

  const overriddenCitlaliMember: TeamMember = {
    ...baseCitlaliMember,
    statRaws: { em: "315.2" },
    stats: resWithUserOverride.resolvedStats as unknown as TeamMemberStats,
  };

  const buffsOverridden = memberBuffs(overriddenCitlaliMember);
  const c1BuffOverridden = buffsOverridden.find((b) => b.id === "citlali-c1");
  assert.ok(c1BuffOverridden, "Citlali C1 buff exists");
  // (115.2 + 200) EM * 2 = 630 Flat ATK
  assert.equal(c1BuffOverridden.value.atkFlat, Math.round((115.2 + 200) * 2), "C1 buff scales reactively to user override (630 Flat ATK)");
});

test("Support Base ATK Scaling (Bennett Burst scaling with live Base ATK)", () => {
  // Bennett Lv90 + Alley Flash (620 Base ATK)
  const resAlley = resolveCharacterStats({
    charId: "bennett",
    charName: "Bennett",
    weaponType: "Sword",
    vision: "Pyro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "the-alley-flash",
      weaponName: "The Alley Flash",
      weaponType: "Sword",
      rarity: 4,
      level: 90,
      baseAtk: 620,
      secondaryStat: "em",
      secondaryValue: 55,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: { additionalStats: {}, buffs: [], debuffs: [], food: {} },
  });

  const bennettMember: TeamMember = {
    id: "bennett-1",
    charId: "bennett",
    charName: "Bennett",
    element: "Pyro",
    weaponType: "Sword",
    weaponId: "the-alley-flash",
    weaponName: "The Alley Flash",
    weaponBaseAtk: 620,
    refinement: 1,
    baseAtk: resAlley.totalBaseAtk,
    cons: [true, false, false, false, false, false], // C1
    pieces: ["", "", "", "", ""],
    artifacts: [],
    stats: resAlley.resolvedStats as unknown as TeamMemberStats,
    enabled: {},
    buffs: [],
  };

  const buffs = memberBuffs(bennettMember);
  const qBuff = buffs.find((b) => b.id === "bennett-q");
  assert.ok(qBuff, "Bennett Burst buff exists");
  // Total Base ATK is ~191 + 620 = 811. Ratio at Lv 10 + C1 (20%) is 1.008 + 0.20 = 1.208
  assert.ok((qBuff.value.atkFlat ?? 0) > 900, "Bennett Burst flat ATK is calculated from live base ATK");
});
