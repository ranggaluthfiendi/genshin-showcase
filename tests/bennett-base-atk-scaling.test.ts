import test from "node:test";
import assert from "node:assert/strict";
import {
  memberBaseAtk,
  SUPPORT_KITS,
  type TeamMember,
} from "../lib/team";

const createBennett = (options: {
  charBaseAtk?: number;
  weaponBaseAtk?: number;
  burstLevel?: number;
  c1?: boolean;
  c5?: boolean;
}): TeamMember => ({
  id: "bennett",
  charId: "bennett",
  charName: "Bennett",
  element: "Pyro",
  weaponType: "Sword",
  weaponId: "weapon",
  weaponName: "Test Sword",
  baseAtk: options.charBaseAtk ?? 191, // Lv 90 Bennett char base ATK
  weaponBaseAtk: options.weaponBaseAtk ?? 454, // Favonius Sword 454
  refinement: 1,
  cons: [
    options.c1 ?? false, // C1
    false, // C2
    false, // C3
    false, // C4
    options.c5 ?? false, // C5 (+3 Burst)
    false, // C6
  ],
  pieces: ["", "", "", "", ""],
  artifacts: [],
  stats: {
    hp: 12397,
    atk: 191 + (options.weaponBaseAtk ?? 454),
    def: 771,
    em: 0,
    er: 126.8,
    critRate: 5,
    critDmg: 50,
  } as any,
  enabled: {},
  buffs: [],
  level: 90,
  talentLevels: {
    na: 1,
    skill: 1,
    burst: options.burstLevel ?? 10,
  },
});

test("memberBaseAtk computes Character Base ATK + Weapon Base ATK strictly without Flat ATK", () => {
  const bennettFavonius = createBennett({ charBaseAtk: 191, weaponBaseAtk: 454 });
  assert.equal(memberBaseAtk(bennettFavonius), 191 + 454); // 645

  const bennettAquila = createBennett({ charBaseAtk: 191, weaponBaseAtk: 674 });
  assert.equal(memberBaseAtk(bennettAquila), 191 + 674); // 865
});

test("Bennett Burst buff dynamically scales based on Base ATK, Burst talent level, and C1", () => {
  const bennettBuffDef = SUPPORT_KITS["Bennett"]?.find((b) => b.id === "bennett-q");
  assert.ok(bennettBuffDef, "Bennett Burst buff def must exist");

  // 1. Bennett C0 Lv10 Burst with Favonius Sword (645 Base ATK * 100.8% = 650 Flat ATK)
  const bennettC0Lv10 = createBennett({ charBaseAtk: 191, weaponBaseAtk: 454, burstLevel: 10, c1: false });
  const buffVal1 = typeof bennettBuffDef!.value === "function" ? bennettBuffDef!.value(bennettC0Lv10) : bennettBuffDef!.value;
  assert.equal(buffVal1.atkFlat, Math.round(645 * 1.008)); // 650

  // 2. Bennett C1 Lv10 Burst with Favonius Sword (645 Base ATK * (100.8% + 20%) = 779 Flat ATK)
  const bennettC1Lv10 = createBennett({ charBaseAtk: 191, weaponBaseAtk: 454, burstLevel: 10, c1: true });
  const buffVal2 = typeof bennettBuffDef!.value === "function" ? bennettBuffDef!.value(bennettC1Lv10) : bennettBuffDef!.value;
  assert.equal(buffVal2.atkFlat, Math.round(645 * (1.008 + 0.20))); // 779

  // 3. Bennett C1 Lv13 Burst (with C5) + Aquila Favonia (865 Base ATK * (119% + 20%) = 1202 Flat ATK)
  const bennettC5Lv10 = createBennett({
    charBaseAtk: 191,
    weaponBaseAtk: 674,
    burstLevel: 10,
    c1: true,
    c5: true, // +3 burst -> Lv 13
  });
  const buffVal3 = typeof bennettBuffDef!.value === "function" ? bennettBuffDef!.value(bennettC5Lv10) : bennettBuffDef!.value;
  assert.equal(buffVal3.atkFlat, Math.round(865 * (1.19 + 0.20))); // 1202
});

test("Bennett buff updates reactively when weapon is swapped from Favonius to Aquila Favonia", () => {
  const bennettBuffDef = SUPPORT_KITS["Bennett"]?.find((b) => b.id === "bennett-q");
  const m = createBennett({ charBaseAtk: 191, weaponBaseAtk: 454, burstLevel: 10, c1: true, c5: true });

  // Initial with Favonius (645 Base ATK)
  const initialBuff = (bennettBuffDef!.value as Function)(m);
  assert.equal(initialBuff.atkFlat, Math.round(645 * 1.39)); // 897

  // Swap weapon to Aquila Favonia (674 Base ATK -> 865 Total Base ATK)
  m.weaponBaseAtk = 674;
  const updatedBuff = (bennettBuffDef!.value as Function)(m);
  assert.equal(updatedBuff.atkFlat, Math.round(865 * 1.39)); // 1202
  assert.ok(updatedBuff.atkFlat > initialBuff.atkFlat);
});

test("Kujou Sara Tengu Juurai scales off her Base ATK generically", () => {
  const saraBuffDef = (SUPPORT_KITS["Sara"] || SUPPORT_KITS["Kujou Sara"])?.find((b) => b.id === "sara-e");
  assert.ok(saraBuffDef, "Sara Skill buff def must exist");

  const sara: TeamMember = {
    id: "sara",
    charId: "sara",
    charName: "Sara",
    element: "Electro",
    weaponType: "Bow",
    weaponId: "harp",
    weaponName: "Skyward Harp",
    baseAtk: 195,
    weaponBaseAtk: 674,
    refinement: 1,
    cons: [false, false, false, false, false, false],
    pieces: ["", "", "", "", ""],
    artifacts: [],
    stats: { hp: 9570, atk: 195 + 674, def: 628, em: 0, er: 100, critRate: 5, critDmg: 50 } as any,
    enabled: {},
    buffs: [],
    level: 90,
    talentLevels: { na: 1, skill: 10, burst: 1 },
  };

  // Sara Base ATK = 195 + 674 = 869. Skill Lv10 = 77.3% -> 672 Flat ATK
  const buff = (saraBuffDef!.value as Function)(sara);
  assert.equal(buff.atkFlat, Math.round(869 * 0.773)); // 672
});
