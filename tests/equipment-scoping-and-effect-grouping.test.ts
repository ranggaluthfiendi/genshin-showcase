import test from "node:test";
import assert from "node:assert/strict";
import { memberBuffs, type TeamMember, type TeamMemberStats } from "../lib/team";
import { parseWeaponPassive } from "../lib/effect-parser";

test("Weapon Passive Grouping: Multiple numeric modifiers (A Thousand Blazing Suns) combine into ONE ActiveBuff with ONE description", () => {
  const atbsText = "Gain the \"Scorching Brilliance\" effect when using an Elemental Skill or Burst: CRIT DMG increased by 20% and ATK increased by 28% for 6s. When in Nightsoul's Blessing, the aforementioned effects are increased by 75%.";
  const parsed = parseWeaponPassive(
    "a-thousand-blazing-suns",
    "A Thousand Blazing Suns",
    "Sunset Reignites the Dawn",
    { r1: { description: atbsText, values: [] } }
  );

  assert.equal(parsed.length, 2, "2 numeric modifiers parsed internally (CDMG & ATK%)");

  const m: TeamMember = {
    id: "mavuika-1",
    charId: "mavuika",
    charName: "Mavuika",
    element: "Pyro",
    weaponType: "Claymore",
    weaponId: "a-thousand-blazing-suns",
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    baseAtk: 741,
    cons: [false, false, false, false, false, false],
    pieces: ["", "", "", "", ""],
    artifacts: [],
    stats: {
      atk: 1000, hp: 12000, em: 0, def: 800, er: 100, critRate: 5, critDmg: 50,
      dmgBonus: 0, dmgBonusPhys: 0, atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0,
      hpPct: 0, hpFlat: 0, dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
      dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
      dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0, dmgBonusSkill: 0,
      dmgBonusBurst: 0, reactionBonus: 0, resShred: 0, resShredPhys: 0,
      defShred: 0, shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    enabled: {},
    buffs: [],
    weaponEffects: parsed,
  };

  const buffs = memberBuffs(m);
  const weaponBuffs = buffs.filter((b) => b.source === "weapon");

  // Verify exactly 1 unified weapon buff row
  assert.equal(weaponBuffs.length, 1, "Exactly ONE unified weapon buff row produced for A Thousand Blazing Suns");
  const b = weaponBuffs[0];
  assert.equal(b.name, "A Thousand Blazing Suns", "Uses weapon source name");
  assert.equal(b.value.critDmg, 20, "Contains CRIT DMG modifier");
  assert.equal(b.value.atkPct, 28, "Contains ATK% modifier in same buff value");
  assert.equal(b.conditionInfo?.type, "state", "Carries Nightsoul condition metadata");
  assert.equal(b.conditionInfo?.label, "Nightsoul's Blessing", "Carries Nightsoul condition label");
});

test("Semantic Condition Separation: Staff of Homa (Self HP < 50%) vs Wolf's Gravestone (Enemy HP < 30%)", () => {
  const homaText = "HP increased by 20%. Additionally, provides an ATK Bonus based on 0.8% of the wielder's Max HP. When the wielder's HP is less than 50%, this ATK bonus is increased by an additional 1% of Max HP.";
  const homaParsed = parseWeaponPassive("staff-of-homa", "Staff of Homa", "Reckless Cinnabar", { r1: { description: homaText, values: [] } });

  const homaCondition = homaParsed.find((e) => e.conditionInfo);
  assert.ok(homaCondition, "Homa has condition info");
  assert.equal(homaCondition.conditionInfo?.type, "hp_below", "Homa is self hp_below");
  assert.equal(homaCondition.conditionInfo?.value, 50, "Homa threshold is 50% HP");
  assert.equal(homaCondition.targetType, "self", "Homa targets self");

  const wgsText = "Increases ATK by 20%. On hit, attacks against opponents with less than 30% HP increase all party members' ATK by 40% for 12s.";
  const wgsParsed = parseWeaponPassive("wolfs-gravestone", "Wolf's Gravestone", "Wolfish Tracker", { r1: { description: wgsText, values: [] } });

  const wgsPartyBuff = wgsParsed.find((e) => e.value === 40);
  assert.ok(wgsPartyBuff, "WGS party buff parsed");
  assert.equal(wgsPartyBuff.conditionInfo?.type, "enemy_hp_below", "WGS is enemy_hp_below");
  assert.equal(wgsPartyBuff.conditionInfo?.value, 30, "WGS threshold is 30% enemy HP");
  assert.equal(wgsPartyBuff.targetType, "party", "WGS targets party");
});

test("Unequipped Weapons produce ZERO condition toggles or buffs", () => {
  const mavuikaMember: TeamMember = {
    id: "mavuika-1",
    charId: "mavuika",
    charName: "Mavuika",
    element: "Pyro",
    weaponType: "Claymore",
    weaponId: "a-thousand-blazing-suns",
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    baseAtk: 741,
    cons: [false, false, false, false, false, false],
    pieces: ["", "", "", "", ""],
    artifacts: [],
    stats: {
      atk: 1000, hp: 12000, em: 0, def: 800, er: 100, critRate: 5, critDmg: 50,
      dmgBonus: 0, dmgBonusPhys: 0, atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0,
      hpPct: 0, hpFlat: 0, dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
      dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
      dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0, dmgBonusSkill: 0,
      dmgBonusBurst: 0, reactionBonus: 0, resShred: 0, resShredPhys: 0,
      defShred: 0, shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    enabled: {},
    buffs: [],
  };

  const buffs = memberBuffs(mavuikaMember);
  assert.ok(!buffs.some((b) => b.id.includes("homa")), "No Homa buffs when Homa is unequipped");
  assert.ok(!buffs.some((b) => b.id.includes("wolfs-gravestone")), "No WGS buffs when WGS is unequipped");
});
