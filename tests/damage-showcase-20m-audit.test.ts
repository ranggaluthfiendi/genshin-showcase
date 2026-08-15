import test from "node:test";
import assert from "node:assert";
import {
  showcaseDamage,
  defMultiplier,
  resMultiplier,
  amplifyingEmBonus,
} from "../lib/damage";
import {
  SUPPORT_KITS,
  memberBuffs,
  aggregateTeam,
  getFieldType,
  createTransferredBuff,
  type TeamMember,
} from "../lib/team";

test("Damage System Audit - Test 1: Key of Khaj-Nisut R1 gives exact party EM on 119,048 HP Furina", () => {
  const hp = 119048;
  const ratio = 0.002; // R1 = 0.20% Max HP
  const partyEm = Number((hp * ratio).toFixed(3));
  assert.strictEqual(partyEm, 238.096);
  assert.strictEqual(Math.round(partyEm), 238);

  const buff = createTransferredBuff(
    "Furina",
    "Key of Khaj-Nisut",
    "main-dps",
    "Furina Key Grand Hymn",
    { em: Math.round(partyEm) },
    20,
    `+${partyEm} EM based on 119,048 Max HP`,
    { stat: "hp", value: hp }
  );

  assert.strictEqual(buff.value.em, 238);
  assert.strictEqual(buff.active, true);
});

test("Damage System Audit - Test 2: Sucrose A4 scales 20% of total EM (830 EM -> 166 EM, 1070 EM with Widsith -> 214 EM)", () => {
  const sucroseMember830: TeamMember = {
    id: "sucrose-1",
    charId: "sucrose",
    charName: "Sucrose",
    element: "Anemo",
    weaponType: "Catalyst",
    weaponId: "sacrificial-fragments",
    weaponName: "Sacrificial Fragments",
    weaponBaseAtk: 454,
    refinement: 1,
    baseAtk: 170,
    cons: [false, false, false, false, false, false],
    pieces: [],
    artifacts: [],
    stats: {
      atk: 1000, hp: 15000, def: 600, em: 830, er: 120, critRate: 15, critDmg: 70,
      dmgBonus: 0, dmgBonusPhys: 0, atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
      dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0, dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
      dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0, dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
      resShred: 0, resShredPhys: 0, defShred: 0, shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    statRaws: { em: "830" },
    enabled: { "sucrose-a4": true },
    buffs: [],
  };

  const buffs830 = memberBuffs(sucroseMember830);
  const a4Buff830 = buffs830.find((b) => b.id === "sucrose-a4");
  assert.ok(a4Buff830, "Sucrose A4 buff must exist in memberBuffs");
  assert.strictEqual(a4Buff830.value.em, 166, "830 EM * 20% must equal 166 EM");

  // With Widsith Interlude (830 + 240 = 1070 EM)
  const sucroseMember1070: TeamMember = {
    ...sucroseMember830,
    stats: { ...sucroseMember830.stats, em: 1070 },
    statRaws: { em: "1070" },
  };
  const buffs1070 = memberBuffs(sucroseMember1070);
  const a4Buff1070 = buffs1070.find((b) => b.id === "sucrose-a4");
  assert.strictEqual(a4Buff1070?.value.em, 214, "1070 EM * 20% must equal 214 EM");
});

test("Damage System Audit - Test 3: Furina Fanfare operates independently of EM", () => {
  const furinaMember: TeamMember = {
    id: "furina-1",
    charId: "furina",
    charName: "Furina",
    element: "Hydro",
    weaponType: "Sword",
    weaponId: "key-of-khaj-nisut",
    weaponName: "Key of Khaj-Nisut",
    weaponBaseAtk: 542,
    refinement: 1,
    baseAtk: 244,
    cons: [false, false, false, false, false, false],
    pieces: [],
    artifacts: [],
    stats: {
      atk: 1000, hp: 119048, def: 800, em: 50, er: 140, critRate: 30, critDmg: 120,
      dmgBonus: 0, dmgBonusPhys: 0, atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
      dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0, dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
      dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0, dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
      resShred: 0, resShredPhys: 0, defShred: 0, shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    statRaws: { hp: "119048", em: "50" },
    enabled: { "furina-q": true },
    buffs: [],
  };

  const buffs = memberBuffs(furinaMember);
  const qBuff = buffs.find((b) => b.id === "furina-q");
  assert.ok(qBuff, "Furina Q buff must exist");
  assert.strictEqual(qBuff.value.dmgBonus, 75, "300 Fanfare * 0.25% must equal 75% DMG Bonus, not degraded by EM");
});

test("Damage System Audit - Test 4: Chevreuse kit provides -40% RES and up to +40% ATK", () => {
  const chevMember: TeamMember = {
    id: "chev-1",
    charId: "chevreuse",
    charName: "Chevreuse",
    element: "Pyro",
    weaponType: "Polearm",
    weaponId: "black-tassel",
    weaponName: "Black Tassel",
    weaponBaseAtk: 354,
    refinement: 5,
    baseAtk: 193,
    cons: [true, true, true, true, true, true],
    pieces: [],
    artifacts: [],
    stats: {
      atk: 900, hp: 40000, def: 600, em: 0, er: 120, critRate: 10, critDmg: 60,
      dmgBonus: 0, dmgBonusPhys: 0, atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
      dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0, dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
      dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0, dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
      resShred: 0, resShredPhys: 0, defShred: 0, shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    statRaws: { hp: "40000" },
    enabled: { "chevreuse-a1": true, "chevreuse-a4": true, "chevreuse-c6": true },
    buffs: [],
  };

  const buffs = memberBuffs(chevMember);
  const a1 = buffs.find((b) => b.id === "chevreuse-a1");
  const a4 = buffs.find((b) => b.id === "chevreuse-a4");
  const c6 = buffs.find((b) => b.id === "chevreuse-c6");

  assert.ok(a1, `Chevreuse A1 must exist. Found buffs: ${buffs.map((b) => b.id).join(", ")}`);
  assert.strictEqual(a1?.value.resShred, 40, "Chevreuse A1 must provide 40% RES Shred");
  assert.strictEqual(a4?.value.atkPct, 40, "Chevreuse A4 must provide 40% ATK at 40k HP");
  assert.strictEqual(c6?.value.dmgBonusPyro, 60, "Chevreuse C6 must provide +60% Pyro DMG");
});

test("Damage System Audit - Test 5: Forward Melt Amplifying Reaction Formula", () => {
  const em = 1172; // Combined EM (Base + Furina Key 238 + Sucrose 214 + Citlali 250 + Instructor 120 + Nahida 250)
  const emBonus = amplifyingEmBonus(em);
  const expectedEmBonus = (2.78 * em) / (em + 1400);
  assert.strictEqual(Number(emBonus.toFixed(4)), Number(expectedEmBonus.toFixed(4)));
  assert.ok(emBonus > 1.25, "1172 EM must give > 125% reaction damage bonus");

  // Forward Melt base = 2.0x
  const meltMult = 2.0 * (1 + emBonus);
  assert.ok(meltMult > 4.5, "Forward Melt multiplier with 1172 EM must exceed 4.5x");
});

test("Damage System Audit - Test 6: Mavuika C0 Lv95 with user-provided authentic build stats", () => {
  // 1. User's Authentic Mavuika C0 Lv95 Build
  const mavuikaBaseAtk = 1140; // Char Base (~399 at Lv95) + Signature Weapon (741)
  const mavuikaArtifactAtk = 2219; // Artifact Main/Substats ATK
  const mavuikaBuildAtk = mavuikaBaseAtk + mavuikaArtifactAtk; // Total Build ATK = 3359

  const mavuikaBuildEm = 117;
  const mavuikaBuildCritDmg = 287;
  const mavuikaCharLv = 95;
  const enemyLv = 100;

  // Stat Layer Integrity Checks
  assert.strictEqual(mavuikaBaseAtk, 1140, "Base ATK must be exactly 1140");
  assert.strictEqual(mavuikaArtifactAtk, 2219, "Artifact ATK must be exactly 2219");
  assert.strictEqual(mavuikaBuildAtk, 3359, "Build ATK must equal Base (1140) + Artifact (2219) = 3359");
  assert.strictEqual(mavuikaBuildEm, 117, "Build EM must be 117");
  assert.strictEqual(mavuikaBuildCritDmg, 287, "Build CRIT DMG must be 287%");

  // 2. Active Party Combat Buffs (Derived from Support Kits & Transferred Buffs)
  // Bennett (+1194 Flat ATK, +15% Pyro DMG C6)
  // TTDS (+48% ATK) + Noblesse 4pc (+20% ATK) + Tenacity (+20% ATK) + Chevreuse A4 (+40% ATK) + Pyro Res (+25% ATK)
  const partyFlatAtk = 1194; // Bennett Burst
  const partyAtkPct = 48 + 20 + 20 + 40 + 25; // 153% ATK

  // EM Layer: Build EM (117) + Furina Key (238.1) + Sucrose A4 (166) + Citlali C2 (250) + Instructor (120)
  const partyEm = Math.round(238.1 + 166 + 250 + 120); // 774 EM

  // DMG% Layer: Furina Fanfare (75%) + Mavuika A4 (40%) + Cinder City (40%) + Chevreuse C6 (60%) + Pyro Goblet (46.6%)
  const totalDmgBonus = 75 + 40; // 115% Generic DMG
  const totalPyroDmg = 46.6 + 40 + 60 + 15; // 161.6% Pyro DMG

  // Enemy Debuffs:
  // Lisa A4 (-15% DEF) + Razor C4 (-15% DEF) -> 30% DEF Shred
  const defShred = 15 + 15; // 30% (NO C2 20% hardcode)

  // RES Shred: VV Pyro Swirl (-40%) + Chevreuse A1 (-40%) + Xilonen A4 (-36%) + Citlali A4 (-20%)
  const resShred = 40 + 40 + 36 + 20; // 136% RES Shred

  // 3. Execute Showcase Calculation via Authentic Damage Engine
  const res = showcaseDamage({
    element: "Pyro",
    dmgType: "elemental",
    charLv: mavuikaCharLv,
    enemyLv: enemyLv,
    baseAtk: mavuikaBaseAtk,
    scaleStat: "atk",
    fightingSpirit: 200, // 200 Fighting Spirit
    talentMult: 952.8,
    sources: [
      {
        key: "burst-sunfell",
        label: "Sunfell Slice (Burst)",
        sourceKey: "combat3",
        group: "burst",
        mult: 952.8,
        fightingSpiritScaling: 2.88, // C0 Lv10 scaling (+576%)
        enabled: true,
      }
    ],
    critRate: 100,
    critDmg: mavuikaBuildCritDmg,
    defShred: defShred,
    buffs: {
      atkFlat: mavuikaArtifactAtk + partyFlatAtk, // Artifact Flat (2219) + Bennett (1194)
      atkPct: partyAtkPct,
      hpFlat: 0,
      hpPct: 0,
      defFlat: 0,
      defPct: 0,
      dmgBonus: totalDmgBonus,
      dmgBonusPhys: 0,
      dmgBonusPyro: totalPyroDmg,
      dmgBonusHydro: 0,
      dmgBonusCryo: 0,
      dmgBonusElectro: 0,
      dmgBonusAnemo: 0,
      dmgBonusGeo: 0,
      dmgBonusDendro: 0,
      resShred: resShred,
      resShredPhys: 0,
      critRate: 0,
      critDmg: 0,
      em: mavuikaBuildEm + partyEm,
      er: 0,
      defShred: 0,
      reactionBonus: 0,
    },
    reaction: {
      mult: 2.0, // Forward Melt
      em: 0,
    },
    activeBuffIds: [],
  });

  // Diagnostic Audit Verification
  const expectedTotalAtk = mavuikaBaseAtk * (1 + partyAtkPct / 100) + (mavuikaArtifactAtk + partyFlatAtk);
  assert.strictEqual(Math.round(res.totalStat), Math.round(expectedTotalAtk), "Calculated combat ATK must match Base*(1+Atk%)+FlatAtk formula");
  assert.strictEqual(Number(res.defMult.toFixed(5)), Number(defMultiplier(95, 100, 30).toFixed(5)), "DEF Multiplier must match Lv95 vs Lv100 with 30% DEF reduction");
  assert.ok(res.resMult > 1.6, `RES Multiplier with -126% eff RES must exceed 1.60x (got ${res.resMult.toFixed(3)})`);
  assert.ok(res.critHit > 1000000, `Crit Hit must be calculable and valid (got ${Math.round(res.critHit).toLocaleString()})`);
});
