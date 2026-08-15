import { test } from "node:test";
import assert from "node:assert/strict";
import { showcaseDamage, type ShowcaseInput } from "../lib/damage";
import {
  weaponEffectsToBuffs,
  SUPPORT_KITS,
  createTransferredBuff,
  type TeamMember,
} from "../lib/team";
import type { Effect } from "../lib/effects";
import { interpolateCharacterBaseStats, calculateWeaponBaseAtk } from "../lib/stat-engine";

test("Forensic Audit 1: Fighting Spirit and Exile Curse Separation", () => {
  // Test case: Mavuika Sunfell Slice with Lv10 talent (800.64% + 2.88% * fightingSpirit)
  // Fighting Spirit is 200 pts -> scaling bonus = +576% ATK -> total multiplier = 1376.64%
  // Exile Curse is 15 stacks on Ichcahuipilli -> +900% DMG bonus into Total DMG Bonus
  const inputWithBoth = {
    baseAtk: 1000,
    talentMult: 800.64,
    fightingSpirit: 200,
    fightingSpiritScaling: 2.88,
    critRate: 100,
    critDmg: 200, // 200% CDMG -> 3.0x multiplier
    charLv: 90,
    state: {
      id: "aegis",
      name: "Aegis Broken",
      res: -55,
      resPhys: -55,
      level: 90,
      note: "Broken state",
    },
    stacks: 15,
    stackPer: 60, // 15 * 60 = +900% DMG
    activeBuffIds: [],
    buffs: {
      atkFlat: 0,
      atkPct: 0,
      dmgBonus: 100, // base 100% bonus
      critRate: 0,
      critDmg: 0,
      resShred: 0,
      defShred: 0,
    } as any,
    dmgType: "elemental" as const,
    element: "Pyro",
    sources: [
      {
        key: "burst" as const,
        label: "Sunfell Slice (Burst)",
        mult: 800.64,
        hits: 1,
        enabled: true,
      },
    ],
    baseline: "burst" as const,
  } as unknown as ShowcaseInput;

  const res = showcaseDamage(inputWithBoth);

  // 1. Verify Talent Scaling vs DMG Bonus Separation
  assert.ok(res.damageEvent, "DamageEvent trace must exist");
  assert.equal(res.damageEvent.fightingSpirit, 200);
  assert.equal(res.damageEvent.fightingSpiritBonus, 576); // 200 * 2.88% = 576%
  assert.equal(res.damageEvent.exileCurseStacks, 15);
  assert.equal(res.damageEvent.exileCurseDmgBonus, 900); // 15 * 60% = 900%

  // 2. Base Talent Hit = ATK (1000) * (800.64% + 576%) / 100 = 1000 * 13.7664 = 13766.4
  const expectedTalentHit = (1000 * (800.64 + 576)) / 100;
  assert.ok(
    Math.abs(res.talentHit - expectedTalentHit) < 0.1,
    `Talent hit must be ${expectedTalentHit}, got ${res.talentHit}`
  );

  // 3. Total DMG Bonus = 100% (Base) + 100% (Buffs) + 900% (Exile Curse) = 1100% -> 11.0x
  assert.equal(res.dmgBonusTotal, 1100);

  // 4. Test when Exile Curse is 0 stacks:
  const inputNoExile = { ...inputWithBoth, stacks: 0 } as unknown as ShowcaseInput;
  const resNoExile = showcaseDamage(inputNoExile);
  assert.equal(resNoExile.damageEvent?.exileCurseDmgBonus, 0);
  assert.equal(resNoExile.dmgBonusTotal, 200); // 100 base + 100 buff
  assert.equal(resNoExile.talentHit, res.talentHit); // Talent scaling is completely unchanged!

  // 5. Test when Fighting Spirit is 0:
  const inputNoFS = { ...inputWithBoth, fightingSpirit: 0 } as unknown as ShowcaseInput;
  const resNoFS = showcaseDamage(inputNoFS);
  assert.equal(resNoFS.damageEvent?.fightingSpiritBonus, 0);
  const expectedNoFSTalentHit = 1000 * (800.64 / 100);
  assert.ok(
    Math.abs(resNoFS.talentHit - expectedNoFSTalentHit) < 0.1,
    `Talent hit without FS must be ${expectedNoFSTalentHit}, got ${resNoFS.talentHit}`
  );
  assert.equal(resNoFS.dmgBonusTotal, 1100); // Exile curse is completely unchanged!
});

test("Forensic Audit 2: The Widsith Mutually Exclusive Note Selector", () => {
  const widsithMember = {
    id: "m1",
    charName: "Klee",
    weaponId: "the-widsith",
    refinement: 5,
    cons: [false, false, false, false, false, false],
    pieces: ["", "", "", "", ""],
    stats: {} as any,
    enabled: {},
    buffs: [],
    weaponEffects: [
      {
        id: "widsith-recitative",
        sourceName: "The Widsith",
        targetType: "self",
        stat: "atkPct",
        value: 120,
        enabled: true,
      },
      {
        id: "widsith-aria",
        sourceName: "The Widsith",
        targetType: "self",
        stat: "dmgBonus",
        value: 96,
        enabled: true,
      },
      {
        id: "widsith-interlude",
        sourceName: "The Widsith",
        targetType: "self",
        stat: "em",
        value: 480,
        enabled: true,
      },
    ] as unknown as Effect[],
    effectState: {
      "weaponfx-the-widsith-self-base": {
        stacks: 0,
        flags: {},
        widsithNote: "recitative",
      },
    },
  } as unknown as TeamMember;

  // 1. Recitative -> +120% ATK (R5)
  const recitativeBuffs = weaponEffectsToBuffs(widsithMember);
  assert.equal(recitativeBuffs.length, 1);
  assert.equal(recitativeBuffs[0].value.atkPct, 120);
  assert.equal(recitativeBuffs[0].value.dmgBonus, undefined);
  assert.equal(recitativeBuffs[0].value.em, undefined);

  // 2. Aria -> +96% All DMG (R5)
  widsithMember.effectState!["weaponfx-the-widsith-self-base"].widsithNote = "aria";
  const ariaBuffs = weaponEffectsToBuffs(widsithMember);
  assert.equal(ariaBuffs.length, 1);
  assert.equal(ariaBuffs[0].value.dmgBonus, 96);
  assert.equal(ariaBuffs[0].value.atkPct, undefined);
  assert.equal(ariaBuffs[0].value.em, undefined);

  // 3. Interlude -> +480 EM (R5)
  widsithMember.effectState!["weaponfx-the-widsith-self-base"].widsithNote = "interlude";
  const interludeBuffs = weaponEffectsToBuffs(widsithMember);
  assert.equal(interludeBuffs.length, 1);
  assert.equal(interludeBuffs[0].value.em, 480);
  assert.equal(interludeBuffs[0].value.atkPct, undefined);
  assert.equal(interludeBuffs[0].value.dmgBonus, undefined);

  // 4. None -> No buff
  widsithMember.effectState!["weaponfx-the-widsith-self-base"].widsithNote = "none";
  const noneBuffs = weaponEffectsToBuffs(widsithMember);
  assert.equal(noneBuffs.length, 1);
  assert.equal(Object.keys(noneBuffs[0].value).length, 0);
});

test("Forensic Audit 3: A Thousand Blazing Suns +75% Scorching Brilliance Scaling", () => {
  const mavuikaSigMember = {
    id: "main-dps",
    charName: "Mavuika",
    weaponId: "a-thousand-blazing-suns",
    refinement: 1,
    cons: [false, false, false, false, false, false],
    pieces: ["", "", "", "", ""],
    stats: {} as any,
    enabled: {},
    buffs: [],
    weaponEffects: [
      {
        id: "blazing-atk",
        sourceName: "A Thousand Blazing Suns",
        targetType: "self",
        stat: "atkPct",
        value: 28,
        enabled: true,
      },
      {
        id: "blazing-cdmg",
        sourceName: "A Thousand Blazing Suns",
        targetType: "self",
        stat: "critDmg",
        value: 20,
        enabled: true,
      },
    ] as unknown as Effect[],
    effectState: {
      "weaponfx-a-thousand-blazing-suns-self-base": {
        stacks: 0,
        flags: { "Nightsoul's Blessing": false },
      },
    },
  } as unknown as TeamMember;

  // 1. Without Nightsoul: R1 base Scorching Brilliance is +28% ATK and +20% CDMG
  const baseBuffs = weaponEffectsToBuffs(mavuikaSigMember);
  assert.equal(baseBuffs.length, 1);
  assert.equal(baseBuffs[0].value.atkPct, 28);
  assert.equal(baseBuffs[0].value.critDmg, 20);

  // 2. Under Nightsoul's Blessing: Values scale by * 1.75 (+75% increase to effect)
  // 28 * 1.75 = 49% ATK, 20 * 1.75 = 35% CDMG
  mavuikaSigMember.effectState!["weaponfx-a-thousand-blazing-suns-self-base"].flags!["Nightsoul's Blessing"] = true;
  const nightsoulBuffs = weaponEffectsToBuffs(mavuikaSigMember);
  assert.equal(nightsoulBuffs.length, 1);
  assert.equal(nightsoulBuffs[0].value.atkPct, 49);
  assert.equal(nightsoulBuffs[0].value.critDmg, 35);
});

test("Forensic Audit 4: Furina C2 Self-HP% Scoping (No Duplicate Team DMG Bonus)", () => {
  const furinaBuffs = SUPPORT_KITS["Furina"];
  assert.ok(Array.isArray(furinaBuffs), "Furina support buffs must exist");

  const c2Def = furinaBuffs.find((b) => b.id === "furina-c2");
  assert.ok(c2Def, "Furina C2 definition must exist");
  assert.equal(c2Def.scope, "self", "Furina C2 must be scoped to self");
  assert.equal((c2Def.value as any).hpPct, 140, "Furina C2 provides up to 140% HP to Furina");
  assert.equal((c2Def.value as any).dmgBonus, undefined, "Furina C2 must NOT provide duplicate DMG bonus");
});

test("Forensic Audit 5: Nahida A1 Scoping & Sucrose A4 Scaling", () => {
  const nahidaBuffs = SUPPORT_KITS["Nahida"];
  assert.ok(Array.isArray(nahidaBuffs), "Nahida support buffs must exist");
  const a1Def = nahidaBuffs.find((b) => b.id === "nahida-a1");
  assert.ok(a1Def, "Nahida A1 definition must exist");
  assert.ok(a1Def.scope === "active" || a1Def.scope === "team", "Nahida A1 must apply to active character");

  const sucroseBuffs = SUPPORT_KITS["Sucrose"];
  assert.ok(Array.isArray(sucroseBuffs), "Sucrose support buffs must exist");
  const a4Def = sucroseBuffs.find((b) => b.id === "sucrose-a4");
  assert.ok(a4Def, "Sucrose A4 definition must exist");
  assert.ok(typeof a4Def.value === "function", "Sucrose A4 must scale dynamically from Sucrose EM");
  const sucroseMember = {
    id: "sucrose-1",
    charName: "Sucrose",
    stats: { em: 800 } as any,
    cons: [false, false, false, false, false, false],
    pieces: ["", "", "", "", ""],
    enabled: {},
    buffs: [],
  } as unknown as TeamMember;
  const dynamicBuff = (a4Def.value as Function)(sucroseMember);
  assert.equal(dynamicBuff.em, 160, "800 EM Sucrose should grant 160 EM (20%) to team");
});

test("Forensic Audit 6: TransferredBuff Simulator", () => {
  const ttdsBuff = createTransferredBuff(
    "Mona",
    "Thrilling Tales of Dragon Slayers",
    "main-dps",
    "TTDS R5 Heritage",
    { atkPct: 48 },
    10
  );

  assert.equal(ttdsBuff.active, true);
  assert.equal(ttdsBuff.value.atkPct, 48);
  assert.equal(ttdsBuff.duration, 10);
  assert.equal(ttdsBuff.remainingDuration, 10);
});

test("Forensic Audit 7: Universal Progression Continuous Scaling to Lv 100", () => {
  const baseData = {
    id: "mavuika",
    name: "Mavuika",
    rarity: 5,
    weaponType: "Claymore",
    vision: "Pyro",
    baseHpLv1: 1067,
    baseHpLv90: 13816,
    baseAtkLv1: 27,
    baseAtkLv90: 359,
    baseDefLv1: 61,
    baseDefLv90: 792,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  };

  const lv90 = interpolateCharacterBaseStats(baseData, 90, 6);
  const lv100 = interpolateCharacterBaseStats(baseData, 100, 6);

  assert.ok(lv100.baseAtk > lv90.baseAtk, "Lv 100 base ATK must exceed Lv 90");
  assert.ok(lv100.baseHp > lv90.baseHp, "Lv 100 base HP must exceed Lv 90");
  assert.ok(lv100.baseDef > lv90.baseDef, "Lv 100 base DEF must exceed Lv 90");

  const wAtk90 = calculateWeaponBaseAtk("Claymore", 5, 90, 674, 6);
  const wAtk100 = calculateWeaponBaseAtk("Claymore", 5, 100, 674, 6);
  assert.ok(wAtk100 > wAtk90, "Lv 100 weapon base ATK must exceed Lv 90");
});
