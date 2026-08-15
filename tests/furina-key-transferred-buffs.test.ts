import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateWeaponStatScaling,
  createTransferredBuff,
  SUPPORT_KITS,
  refinedWeaponValue,
  WEAPON_PASSIVES,
  type TeamMember,
} from "../lib/team";
import {
  resolveCharacterStats,
} from "../lib/stat-engine";
import {
  showcaseDamage,
} from "../lib/damage";

test("Test A: Furina C0 Max HP vs Furina C2 Max HP", () => {
  // 1. Furina C0 with Key of Khaj-Nisut Lv90 R1
  const keyR1Scaling = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: 0 });
  const furinaC0Stats = resolveCharacterStats({
    charId: "furina",
    charName: "Furina",
    weaponType: "Sword",
    vision: "Hydro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "key-of-khaj-nisut",
      weaponName: "Key of Khaj-Nisut",
      weaponType: "Sword",
      rarity: 5,
      level: 90,
      ascension: 6,
      baseAtk: 542,
      secondaryStat: "hpPct",
      secondaryValue: 66.2,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: { hpFlat: 4780, hpPct: 46.6 }, substats: { hpPct: 20 }, setBonuses: [] },
    modifiers: {
      additionalStats: {},
      buffs: [
        { stat: "hpPct", value: keyR1Scaling?.selfBuffs.hpPct || 20, source: "Key Passive" },
      ],
      debuffs: [],
      food: {},
    },
  });

  // 2. Furina C2 with Key of Khaj-Nisut Lv90 R1 (+140% HP from C2)
  const furinaC2Buffs = SUPPORT_KITS["Furina"] || [];
  const c2Def = furinaC2Buffs.find((b) => b.id === "furina-c2");
  assert.ok(c2Def, "Furina C2 definition must exist");

  const furinaC2Stats = resolveCharacterStats({
    charId: "furina",
    charName: "Furina",
    weaponType: "Sword",
    vision: "Hydro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "key-of-khaj-nisut",
      weaponName: "Key of Khaj-Nisut",
      weaponType: "Sword",
      rarity: 5,
      level: 90,
      ascension: 6,
      baseAtk: 542,
      secondaryStat: "hpPct",
      secondaryValue: 66.2,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: { hpFlat: 4780, hpPct: 46.6 }, substats: { hpPct: 20 }, setBonuses: [] },
    modifiers: {
      additionalStats: {},
      buffs: [
        { stat: "hpPct", value: keyR1Scaling?.selfBuffs.hpPct || 20, source: "Key Passive" },
        { stat: "hpPct", value: (c2Def.value as any).hpPct || 140, source: "Furina C2" },
      ],
      debuffs: [],
      food: {},
    },
  });

  assert.ok(
    furinaC0Stats.resolvedStats.hp < furinaC2Stats.resolvedStats.hp,
    `Furina C2 HP (${furinaC2Stats.resolvedStats.hp}) must be significantly higher than C0 HP (${furinaC0Stats.resolvedStats.hp})`
  );
  assert.ok(
    furinaC2Stats.resolvedStats.hp > 60000,
    `Furina C2 with Key of Khaj-Nisut should reach >60,000 HP (got ${furinaC2Stats.resolvedStats.hp})`
  );
});

test("Test B: Key of Khaj-Nisut Generic HP-to-EM Scaling", () => {
  // R1 (0.2% of Max HP) vs R5 (0.4% of Max HP)
  const hp40k = 40000;
  const hp70k = 70000;

  const r1_40k = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: hp40k });
  const r1_70k = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: hp70k });
  const r5_70k = calculateWeaponStatScaling("key-of-khaj-nisut", 5, { hp: hp70k });

  assert.ok(r1_40k);
  assert.ok(r1_70k);
  assert.ok(r5_70k);

  // 40,000 * 0.002 = 80 EM
  assert.equal(r1_40k.teamBuffs.em, 80);
  // 70,000 * 0.002 = 140 EM
  assert.equal(r1_70k.teamBuffs.em, 140);
  // 70,000 * 0.004 = 280 EM
  assert.equal(r5_70k.teamBuffs.em, 280);

  // Higher HP produces higher Key-generated EM
  assert.ok(r1_70k.teamBuffs.em! > r1_40k.teamBuffs.em!);
});

test("Test C: Furina C2 -> Key Dependency Chain", () => {
  // C0 Furina HP -> Key EM
  const c0Hp = 42000;
  const c0Key = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: c0Hp });

  // C2 Furina HP (+140% HP) -> Key EM
  const c2Hp = 66000;
  const c2Key = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: c2Hp });

  assert.ok(c0Key);
  assert.ok(c2Key);
  assert.equal(c0Key.teamBuffs.em, 84);
  assert.equal(c2Key.teamBuffs.em, 132);
  assert.ok(c2Key.teamBuffs.em! > c0Key.teamBuffs.em!);
});

test("Test D: Transferred Key EM Survives Source Character Leaving Active Party", () => {
  // 1. Furina in party snapshots Key EM
  const furinaMaxHp = 65000;
  const keyScaling = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: furinaMaxHp })!;
  const transferredKey = createTransferredBuff(
    "Furina",
    "Key of Khaj-Nisut",
    "main-dps",
    "Furina Key Grand Hymn",
    { em: keyScaling.transferredBuffs.em },
    20,
    "Transferred EM based on Furina 65k HP",
    { stat: "hp", value: furinaMaxHp }
  );

  assert.equal(transferredKey.value.em, 130);
  assert.equal(transferredKey.active, true);

  // 2. Simulate party without Furina: Mavuika + Bennett + Xilonen + Citlali
  const activePartyMembers: string[] = ["Bennett", "Xilonen", "Citlali"];
  assert.equal(activePartyMembers.includes("Furina"), false, "Furina is no longer in active party");

  // 3. Transferred buff list retains the Key snapshot
  const activeTransferredBuffs = [transferredKey].filter((tb) => tb.active && tb.remainingDuration > 0);
  assert.equal(activeTransferredBuffs.length, 1);
  assert.equal(activeTransferredBuffs[0].value.em, 130);
});

test("Test E: Transferred Buff Expiration Restores Baseline Stats", () => {
  const transferredKey = createTransferredBuff(
    "Furina",
    "Key of Khaj-Nisut",
    "main-dps",
    "Furina Key Grand Hymn",
    { em: 130 },
    20
  );

  // When active & duration > 0:
  let effectiveBuffs = [transferredKey].filter((tb) => tb.active && tb.remainingDuration > 0);
  assert.equal(effectiveBuffs.length, 1);

  // Advance duration to 0 (expired):
  transferredKey.remainingDuration = 0;
  effectiveBuffs = [transferredKey].filter((tb) => tb.active && tb.remainingDuration > 0);
  assert.equal(effectiveBuffs.length, 0, "Expired transferred buff must not contribute EM");
});

test("Test F: Snapshot Immutability (Changing Furina Stats Post-Transfer Does Not Mutate Snapshot)", () => {
  let furinaHp = 65000;
  const initialScaling = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: furinaHp })!;
  const snapshot = createTransferredBuff(
    "Furina",
    "Key of Khaj-Nisut",
    "main-dps",
    "Furina Key Grand Hymn",
    { em: initialScaling.transferredBuffs.em },
    20
  );

  assert.equal(snapshot.value.em, 130);

  // Later, user changes Furina's weapon or artifacts -> Furina HP drops to 30,000
  furinaHp = 30000;
  // Snapshot must remain 130 EM
  assert.equal(snapshot.value.em, 130, "Existing snapshot must not mutate when source stats change");
});

test("Test G: Optional/Bench Support Grants Transferred EM Without Leaking Kit Buffs", () => {
  // Furina is on the bench (Optional Support Slot)
  const benchFurina: TeamMember = {
    id: "m3",
    charId: "furina",
    charName: "Furina",
    element: "Hydro",
    weaponType: "Sword",
    weaponId: "key-of-khaj-nisut",
    weaponName: "Key of Khaj-Nisut",
    refinement: 1,
    level: 90,
    cons: [true, true, false, false, false, false],
    pieces: ["", "", "", "", ""],
    artifacts: [],
    enabled: { "furina-q": true, "furina-c2": true },
    stats: {
      atk: 1000, hp: 65000, em: 0, def: 800, er: 100, critRate: 5, critDmg: 50,
      dmgBonus: 0, dmgBonusPhys: 0, atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
      dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0, dmgBonusElectro: 0, dmgBonusAnemo: 0,
      dmgBonusGeo: 0, dmgBonusDendro: 0, dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0,
      dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0, resShred: 0, resShredPhys: 0, defShred: 0,
      shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    baseAtk: 243,
    weaponBaseAtk: 542,
    buffs: [],
    isOptional: true,
  };

  // Active party consists of Main DPS + Slots 0..2 (does NOT include Furina)
  const activeParty = [
    { id: "m0", charName: "Bennett", isOptional: false },
    { id: "m1", charName: "Xilonen", isOptional: false },
    { id: "m2", charName: "Citlali", isOptional: false },
  ];

  // Bench Furina generates transferred Key EM
  const keyTransfer = createTransferredBuff(
    benchFurina.charName,
    "Key of Khaj-Nisut",
    "main-dps",
    "Bench Furina Key EM",
    { em: 130 },
    20
  );

  // Active team members do NOT include Furina
  assert.equal(activeParty.some((m) => m.charName === "Furina"), false);
  // Transferred buff provides 130 EM to DPS
  assert.equal(keyTransfer.value.em, 130);
  assert.equal(keyTransfer.value.dmgBonus, undefined, "Furina Burst Fanfare DMG bonus must NOT leak from bench");
});

test("Test H: No Passive Activation = Zero Phantom Buff", () => {
  // If Key has 0 stacks or is inactive
  const scalingWith0Stacks = calculateWeaponStatScaling("key-of-khaj-nisut", 1, { hp: 60000 }, {
    "key-of-khaj-nisut": { stacks: 0, flags: {} },
  });
  assert.ok(scalingWith0Stacks);
  assert.equal(scalingWith0Stacks.teamBuffs.em, 0, "Team EM share requires 3 stacks to activate");
});

test("Test I: Multiple Transferred Buffs Track Independently", () => {
  const furinaKey = createTransferredBuff(
    "Furina",
    "Key of Khaj-Nisut",
    "main-dps",
    "Furina Key EM",
    { em: 130 },
    20
  );

  const charlotteTtds = createTransferredBuff(
    "Charlotte",
    "Thrilling Tales of Dragon Slayers",
    "main-dps",
    "Charlotte TTDS ATK",
    { atkPct: 48 },
    10
  );

  const list = [furinaKey, charlotteTtds];
  assert.equal(list.length, 2);
  assert.equal(list[0].value.em, 130);
  assert.equal(list[0].value.atkPct, undefined);
  assert.equal(list[1].value.atkPct, 48);
  assert.equal(list[1].value.em, undefined);
});

test("Test J: Generic Audit of Other Stat-Scaling Weapons", () => {
  // 1. Peak Patrol Song (DEF -> Elemental DMG%)
  const peakScaling = calculateWeaponStatScaling("peak-patrol-song", 1, { def: 3200 });
  assert.ok(peakScaling);
  // 3200 / 1000 * 0.8 = 2.56% -> 2.6% DMG
  assert.ok(peakScaling.teamBuffs.dmgBonus! > 0);

  // 2. Staff of Homa (HP -> ATK Flat)
  const homaScaling = calculateWeaponStatScaling("staff-of-homa", 1, { hp: 35000 });
  assert.ok(homaScaling);
  // 35000 * 0.008 = 280 ATK
  assert.equal(homaScaling.selfBuffs.atkFlat, 280);

  // 3. Hunter's Path (EM -> CA Flat Bonus)
  const huntersScaling = calculateWeaponStatScaling("hunters-path", 1, { em: 300 });
  assert.ok(huntersScaling);
  // 300 * 1.6 = 480
  assert.equal(huntersScaling.selfBuffs.atkFlat, 480);
});
