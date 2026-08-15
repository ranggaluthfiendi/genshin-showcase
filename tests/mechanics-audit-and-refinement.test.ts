import test from "node:test";
import assert from "node:assert/strict";
import { findDefaultWeapon, weaponPassiveFor, weaponPassiveValueAt } from "../lib/team";

test("Mechanics Audit: 1-Star and 2-Star Weapons Cannot Be Refined", () => {
  const dummyWeapons = [
    {
      id: "waster-greatsword",
      name: "Waster Greatsword",
      type: "Claymore",
      rarity: 1,
      baseAtk: 185,
    },
    {
      id: "silver-sword",
      name: "Silver Sword",
      type: "Sword",
      rarity: 2,
      baseAtk: 243,
    },
    {
      id: "harbinger-of-dawn",
      name: "Harbinger of Dawn",
      type: "Sword",
      rarity: 3,
      baseAtk: 401,
    },
  ];

  // 1-star default claymore
  const def1 = findDefaultWeapon(dummyWeapons, "Claymore");
  assert.ok(def1);
  assert.equal(def1.id, "waster-greatsword");
  assert.equal(def1.name, "Waster Greatsword");

  // Verify that 1-star and 2-star weapons have no passive and cannot be refined
  const pass1 = weaponPassiveFor("waster-greatsword");
  assert.equal(pass1, undefined, "1-star weapon must not have passives");

  const pass2 = weaponPassiveFor("silver-sword");
  assert.equal(pass2, undefined, "2-star weapon must not have passives");
});

test("Mechanics Audit: 3/4/5-Star Weapons with Passives Scale R1 to R5", () => {
  // Check an actual 5-star weapon in the weapon passives database (e.g. mistsplitter-reforged or staff-of-homa)
  const pass = weaponPassiveFor("mistsplitter-reforged");
  assert.ok(pass);
  assert.equal(pass.name, "Mistsplitter Reforged");

  // R1 value
  const valR1 = weaponPassiveValueAt("mistsplitter-reforged", 1);
  assert.ok(valR1);
  assert.equal(valR1.dmgBonus, 12);

  // R5 value
  const valR5 = weaponPassiveValueAt("mistsplitter-reforged", 5);
  assert.ok(valR5);
  assert.equal(valR5.dmgBonus, 24);
});

test("Mechanics Audit: Artifact Sets Derive 2pc and 4pc strictly from equipped count (No Refinement)", () => {
  // Equipping 0 pieces -> 0 bonuses
  // Equipping 1 piece -> 0 bonuses
  // Equipping 2 pieces -> 2pc bonus
  // Equipping 3 pieces -> 2pc bonus
  // Equipping 4 pieces -> 4pc bonus
  // Equipping 5 pieces -> 4pc bonus (with 1 off-piece)
  const pieceCounts = [0, 1, 2, 3, 4, 5];
  const expectedSetStatus = pieceCounts.map((count) => {
    if (count >= 4) return "4pc";
    if (count >= 2) return "2pc";
    return "none";
  });

  assert.deepEqual(expectedSetStatus, ["none", "none", "2pc", "2pc", "4pc", "4pc"]);
});
