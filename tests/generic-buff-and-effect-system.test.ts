import { test, describe } from "node:test";
import assert from "node:assert";
import {
  memberBuffs,
  aggregateTeam,
  mergeBuffValues,
  findArtifactSet,
  SUPPORT_KITS,
  WEAPON_PASSIVES,
  type TeamMember,
  type TeamMemberStats,
  type TeamBuffValue,
} from "../lib/team";
import { showcaseDamage } from "../lib/damage";

const MOCK_STATS: TeamMemberStats = {
  atk: 1000,
  hp: 15000,
  em: 0,
  def: 800,
  er: 100,
  critRate: 5,
  critDmg: 50,
  dmgBonus: 0,
  dmgBonusPhys: 0,
  atkPct: 0,
  atkFlat: 0,
  defPct: 0,
  defFlat: 0,
  hpPct: 0,
  hpFlat: 0,
  dmgBonusPyro: 0,
  dmgBonusHydro: 0,
  dmgBonusCryo: 0,
  dmgBonusElectro: 0,
  dmgBonusAnemo: 0,
  dmgBonusGeo: 0,
  dmgBonusDendro: 0,
  dmgBonusNa: 0,
  dmgBonusCa: 0,
  dmgBonusPlunge: 0,
  dmgBonusSkill: 0,
  dmgBonusBurst: 0,
  reactionBonus: 0,
  resShred: 0,
  resShredPhys: 0,
  defShred: 0,
  shieldStrength: 0,
  healingBonus: 0,
  incomingHealing: 0,
};

describe("Generic Buff & Effect Calculation System End-to-End Suite", () => {
  test("Citlali Support Kit contains A4 (-20% Cryo/Pyro RES), C1, C2, and C6 team buffs", () => {
    const citlaliKit = SUPPORT_KITS["Citlali"];
    assert.ok(citlaliKit, "Citlali kit should exist in SUPPORT_KITS");
    assert.ok(citlaliKit.length >= 4, "Citlali kit should have at least 4 entries");

    const a4 = citlaliKit.find((b) => b.id === "citlali-a4");
    assert.ok(a4, "Citlali A4 passive should exist");
    assert.strictEqual(a4?.scope, "team");
    assert.strictEqual(typeof a4?.value === "object" ? a4.value.resShred : undefined, 20);

    const c6 = citlaliKit.find((b) => b.id === "citlali-c6");
    assert.ok(c6, "Citlali C6 passive should exist");
    assert.strictEqual(c6?.scope, "team");
  });

  test("Scroll of the Hero of Cinder City has 12% base and scales to 40% with Nightsoul's Blessing", () => {
    const cinderCity = findArtifactSet("scroll-of-the-hero-of-cinder-city");
    assert.ok(cinderCity, "Cinder City should exist in ARTIFACT_SETS");
    assert.strictEqual(cinderCity?.set4pc.scope, "team");
    assert.strictEqual(cinderCity?.set4pc.value?.dmgBonus, 12);
    assert.strictEqual(cinderCity?.set4pc.conditionInfo?.label, "Nightsoul's Blessing");
    assert.ok(
      Math.abs((cinderCity?.set4pc.conditionInfo?.multiplier ?? 0) - 3.3333333333333335) < 0.001,
      "Multiplier should scale 12% to 40%"
    );

    // Test member wearing Cinder City 4pc without Nightsoul flag
    const supportWithoutNightsoul: TeamMember = {
      id: "citlali-1",
      charId: "citlali",
      charName: "Citlali",
      element: "Cryo",
      weaponType: "Catalyst",
      weaponId: "starcallers-watch",
      weaponName: "Starcaller's Watch",
      weaponBaseAtk: 542,
      baseAtk: 200,
      refinement: 1,
      cons: [false, false, false, false, false, false],
      talentLevels: { na: 10, skill: 10, burst: 10 },
      artifacts: [],
      pieces: [
        "scroll-of-the-hero-of-cinder-city",
        "scroll-of-the-hero-of-cinder-city",
        "scroll-of-the-hero-of-cinder-city",
        "scroll-of-the-hero-of-cinder-city",
        "",
      ],
      stats: { ...MOCK_STATS, em: 600 },
      enabled: {},
      effectState: {},
      buffs: [],
    };

    const buffsInactive = memberBuffs(supportWithoutNightsoul);
    const cinderBuffInactive = buffsInactive.find((b) => b.id.includes("cinder-city"));
    assert.ok(cinderBuffInactive, "Cinder City 4pc buff row should exist");
    assert.strictEqual(cinderBuffInactive?.value.dmgBonus, 12);

    // Test member wearing Cinder City 4pc WITH Nightsoul flag active
    const supportWithNightsoul: TeamMember = {
      ...supportWithoutNightsoul,
      effectState: {
        [cinderBuffInactive!.id]: {
          stacks: 0,
          flags: { "Nightsoul's Blessing": true },
        },
      },
    };

    const buffsActive = memberBuffs(supportWithNightsoul);
    const cinderBuffActive = buffsActive.find((b) => b.id.includes("cinder-city"));
    assert.ok(cinderBuffActive, "Active Cinder City 4pc buff row should exist");
    assert.strictEqual(cinderBuffActive?.value.dmgBonus, 40);
  });

  test("Mavuika Signature Weapon 'A Thousand Blazing Suns' scales by +75% under Nightsoul's Blessing", () => {
    const sunsWeapon = WEAPON_PASSIVES.find((w) => w.weaponId === "a-thousand-blazing-suns");
    assert.ok(sunsWeapon, "A Thousand Blazing Suns should exist in WEAPON_PASSIVES");
    assert.strictEqual(sunsWeapon?.conditionInfo?.label, "Nightsoul's Blessing");
    assert.strictEqual(sunsWeapon?.conditionInfo?.multiplier, 1.75);

    const mavuikaR1NoNightsoul: TeamMember = {
      id: "mavuika-1",
      charId: "mavuika",
      charName: "Mavuika",
      element: "Pyro",
      weaponType: "Claymore",
      weaponId: "a-thousand-blazing-suns",
      weaponName: "A Thousand Blazing Suns",
      weaponBaseAtk: 542,
      baseAtk: 342,
      refinement: 1,
      cons: [false, false, false, false, false, false],
      talentLevels: { na: 10, skill: 10, burst: 10 },
      artifacts: [],
      pieces: ["", "", "", "", ""],
      stats: { ...MOCK_STATS },
      enabled: {},
      effectState: {},
      buffs: [],
    };

    const buffsR1 = memberBuffs(mavuikaR1NoNightsoul);
    const sunsBuffR1 = buffsR1.find((b) => b.id.includes("blazing-suns"));
    assert.ok(sunsBuffR1, "A Thousand Blazing Suns buff should exist");
    assert.strictEqual(sunsBuffR1?.value.critDmg, 20);
    assert.strictEqual(sunsBuffR1?.value.atkPct, 28);

    const mavuikaR1Nightsoul: TeamMember = {
      ...mavuikaR1NoNightsoul,
      effectState: {
        [sunsBuffR1!.id]: {
          stacks: 0,
          flags: { "Nightsoul's Blessing": true },
        },
      },
    };

    const buffsR1Nightsoul = memberBuffs(mavuikaR1Nightsoul);
    const sunsBuffR1Nightsoul = buffsR1Nightsoul.find((b) => b.id.includes("blazing-suns"));
    assert.ok(sunsBuffR1Nightsoul, "Active Blazing Suns buff should exist");
    assert.strictEqual(sunsBuffR1Nightsoul?.value.critDmg, 35); // 20 * 1.75
    assert.strictEqual(sunsBuffR1Nightsoul?.value.atkPct, 49); // 28 * 1.75
  });

  test("Starcaller's Watch grants party +28% Cryo & Pyro DMG bonus", () => {
    const starcaller = WEAPON_PASSIVES.find((w) => w.weaponId === "starcallers-watch");
    assert.ok(starcaller, "Starcaller's Watch should exist in WEAPON_PASSIVES");
    assert.strictEqual(starcaller?.scope, "team");
    assert.strictEqual(typeof starcaller?.value === "object" ? starcaller.value.dmgBonusPyro : undefined, 28);

    const citlali: TeamMember = {
      id: "citlali-1",
      charId: "citlali",
      charName: "Citlali",
      element: "Cryo",
      weaponType: "Catalyst",
      weaponId: "starcallers-watch",
      weaponName: "Starcaller's Watch",
      weaponBaseAtk: 542,
      baseAtk: 200,
      refinement: 1,
      cons: [false, false, false, false, false, false],
      talentLevels: { na: 10, skill: 10, burst: 10 },
      artifacts: [],
      pieces: ["", "", "", "", ""],
      stats: { ...MOCK_STATS },
      enabled: {},
      effectState: {},
      buffs: [],
    };

    const buffs = memberBuffs(citlali);
    const starBuff = buffs.find((b) => b.id === "starcallers-watch");
    assert.ok(starBuff, "Starcaller's Watch buff row should exist");
    assert.strictEqual(starBuff?.scope, "team");
    assert.strictEqual(starBuff?.value.dmgBonusPyro, 28);
  });

  test("Full Test Scenario: Mavuika (Blazing Suns, Crimson Witch) + Citlali (Starcaller's Watch, Cinder City) + Melt + Food + Potion", () => {
    // 1. Setup Citlali Support
    const citlali: TeamMember = {
      id: "citlali-1",
      charId: "citlali",
      charName: "Citlali",
      element: "Cryo",
      weaponType: "Catalyst",
      weaponId: "starcallers-watch",
      weaponName: "Starcaller's Watch",
      weaponBaseAtk: 542,
      baseAtk: 200,
      refinement: 1,
      cons: [false, false, false, false, false, false],
      talentLevels: { na: 10, skill: 10, burst: 10 },
      artifacts: [],
      pieces: [
        "scroll-of-the-hero-of-cinder-city",
        "scroll-of-the-hero-of-cinder-city",
        "scroll-of-the-hero-of-cinder-city",
        "scroll-of-the-hero-of-cinder-city",
        "",
      ],
      stats: { ...MOCK_STATS, em: 600 },
      enabled: {},
      effectState: {
        "pieces-scroll-of-the-hero-of-cinder-city-4pc": {
          stacks: 0,
          flags: { "Nightsoul's Blessing": true },
        },
      },
      buffs: [],
    };

    // 2. Aggregate Team Buffs from Citlali
    const teamBuffAgg = aggregateTeam([citlali]);
    assert.strictEqual(teamBuffAgg.resShred, 20, "Citlali A4 RES shred should be 20%");
    assert.strictEqual(teamBuffAgg.dmgBonus, 40, "Cinder City 4pc should provide +40% generic DMG bonus");
    assert.strictEqual(teamBuffAgg.dmgBonusPyro, 28, "Starcaller's Watch should provide +28% Pyro DMG bonus");
    assert.strictEqual((teamBuffAgg.dmgBonus ?? 0) + (teamBuffAgg.dmgBonusPyro ?? 0), 68, "Combined = 68%");

    // 3. Food & Potion Buffs: Adeptus (+372 ATK, +12% CR) & Pyro DMG Potion (+25% Pyro DMG)
    const foodBuffs: TeamBuffValue = {
      atkFlat: 372,
      critRate: 12,
      dmgBonusPyro: 25,
    };

    // 4. Mavuika Self Buffs (A Thousand Blazing Suns under Nightsoul)
    const mavuikaSelf: TeamMember = {
      id: "mavuika-1",
      charId: "mavuika",
      charName: "Mavuika",
      element: "Pyro",
      weaponType: "Claymore",
      weaponId: "a-thousand-blazing-suns",
      weaponName: "A Thousand Blazing Suns",
      weaponBaseAtk: 542,
      baseAtk: 342,
      refinement: 1,
      cons: [false, false, false, false, false, false],
      talentLevels: { na: 10, skill: 10, burst: 10 },
      artifacts: [],
      pieces: [
        "crimson-witch-of-flames",
        "crimson-witch-of-flames",
        "crimson-witch-of-flames",
        "crimson-witch-of-flames",
        "",
      ],
      stats: { ...MOCK_STATS, atk: 1200, critRate: 60, critDmg: 160 },
      enabled: {},
      effectState: {
        "weaponfx-a-thousand-blazing-suns": {
          stacks: 0,
          flags: { "Nightsoul's Blessing": true },
        },
        "a-thousand-blazing-suns": {
          stacks: 0,
          flags: { "Nightsoul's Blessing": true },
        },
      },
      buffs: [],
    };

    const mavuikaBuffs = memberBuffs(mavuikaSelf);
    let combinedBuffs: TeamBuffValue = mergeBuffValues(teamBuffAgg, foodBuffs);
    for (const b of mavuikaBuffs) {
      if (!b.locked) {
        combinedBuffs = mergeBuffValues(combinedBuffs, b.value);
      }
    }

    // Verify aggregate totals
    assert.strictEqual(combinedBuffs.resShred, 20);
    assert.strictEqual(combinedBuffs.atkFlat, 372);
    // DMG Bonus: 80% generic (40% Cinder + 40% Mavuika A4) + 68% Pyro (28% Starcaller + 25% Potion + 15% Crimson Witch 2pc) = 148%
    assert.strictEqual(combinedBuffs.dmgBonus, 80);
    assert.strictEqual(combinedBuffs.dmgBonusPyro, 68);
    assert.strictEqual((combinedBuffs.dmgBonus ?? 0) + (combinedBuffs.dmgBonusPyro ?? 0), 148);

    // 5. Calculate Final Showcase Damage with Melt on Cryo Aura
    const result = showcaseDamage({
      baseAtk: 900,
      critRate: 60,
      critDmg: 160,
      charLv: 90,
      enemyLv: 100,
      buffs: combinedBuffs as any,
      element: "Pyro",
      sources: [
        {
          key: "burst",
          sourceKey: "combat2",
          group: "burst",
          label: "Ancient Flame Burst",
          mult: 800,
          enabled: true,
          hits: 1,
        },
      ],
      reactionScenario: {
        reactionId: "melt",
        triggerCharacter: "main-dps",
        triggerElement: "pyro",
        auraElement: "cryo",
        triggerEM: 200,
        triggerLevel: 90,
        enabled: true,
      },
    });

    assert.notStrictEqual(result.isCalculable, false);
    assert.ok(result.totalAtk > 900, `Total ATK (${result.totalAtk}) should exceed base ATK (900)`);
    assert.strictEqual(result.totalResShred, 20);
    assert.ok(result.dmgBonusTotal >= 248, `Total DMG Bonus (${result.dmgBonusTotal}%) should be >= 248%`);
    assert.strictEqual(result.reaction.name, "Melt");
    assert.ok(result.reaction.mult >= 2.0, `Reaction multiplier (${result.reaction.mult}) should be >= 2.0x`);
    assert.ok(result.critHit > 0, "Crit hit damage should be positive");
    assert.ok(result.nonCrit > 0, "Non-crit damage should be positive");
    assert.ok(result.expected > 0, "Expected damage should be positive");
  });
});
