import { unstable_cache } from "next/cache";
import { getArtifactData } from "@/lib/artifact-data";
import { parseArtifactEffect, extractSetAmplifier, type SetAmplifier } from "@/lib/effect-parser";
import type { EffectParseStatus } from "@/lib/effects";
import { WEAPON_PASSIVES } from "@/lib/team";

type EffectCoverage = {
  id: string;
  stat: string;
  value: number;
  valueType: string;
  target: string;
  parseStatus?: EffectParseStatus;
  stacks?: { maximumStacks: number; hasStacks: boolean } | null;
  condition?: { type: string; label?: string } | null;
  cooldown?: number | null;
  duration?: number | null;
  trigger?: string | null;
};

type SetCoverage = {
  name: string;
  id: string;
  lunarisId?: string;
  rarity: number;
  effectTextAvailable: boolean;
  parseStatus: "parsed" | "partially_parsed" | "unparsed";
  effects: EffectCoverage[];
  amplifier: SetAmplifier | null;
  note?: string;
};

const summarize = (e: ReturnType<typeof parseArtifactEffect>[number]): EffectCoverage => ({
  id: e.id,
  stat: e.stat,
  value: e.value,
  valueType: e.valueType,
  target: e.targetType,
  parseStatus: e.parseStatus,
  stacks: e.stacks ? { maximumStacks: e.stacks.maximumStacks, hasStacks: e.stacks.hasStacks } : null,
  condition: e.conditionInfo ? { type: e.conditionInfo.type, label: e.conditionInfo.label } : null,
  cooldown: e.cooldown?.seconds ?? null,
  duration: e.durationInfo?.seconds ?? null,
  trigger: e.trigger ?? null,
});

const getCoverage = unstable_cache(
  async () => {
    const { data: artifacts, version, error, lunarisCount } = await getArtifactData();

    const sets: SetCoverage[] = [];
    let totalEffects = 0;
    let setsWithStacks = 0;
    let setsWithConditions = 0;
    let setsWithCooldowns = 0;
    const statusCounts: Record<string, number> = {};

    for (const a of artifacts) {
      if (!a.effectTextAvailable) {
        sets.push({
          name: a.name,
          id: a.id,
          lunarisId: a.lunarisId,
          rarity: a.rarity,
          effectTextAvailable: false,
          parseStatus: "unparsed",
          effects: [],
          amplifier: null,
          note: "no effect text in any provider — needs manual review or a new data source",
        });
        statusCounts.unparsed = (statusCounts.unparsed ?? 0) + 1;
        continue;
      }

      const all = [
        ...parseArtifactEffect(a.id, a.name, 2, a.effect2Pc),
        ...parseArtifactEffect(a.id, a.name, 4, a.effect4Pc),
      ];
      const amplifier = extractSetAmplifier(a.effect4Pc);

      const hasStacks = all.some((e) => e.stacks?.hasStacks);
      const hasConditions = all.some((e) => e.conditionInfo);
      const hasCooldowns = all.some((e) => e.cooldown);

      let parseStatus: SetCoverage["parseStatus"];
      if (all.length === 0) {
        parseStatus = "unparsed";
      } else if (all.some((e) => e.parseStatus === "partially_parsed")) {
        parseStatus = "partially_parsed";
      } else {
        parseStatus = "parsed";
      }

      if (hasStacks) setsWithStacks++;
      if (hasConditions) setsWithConditions++;
      if (hasCooldowns) setsWithCooldowns++;
      statusCounts[parseStatus] = (statusCounts[parseStatus] ?? 0) + 1;
      totalEffects += all.length;

      sets.push({
        name: a.name,
        id: a.id,
        lunarisId: a.lunarisId,
        rarity: a.rarity,
        effectTextAvailable: true,
        parseStatus,
        effects: all.map(summarize),
        amplifier: amplifier
          ? {
              trigger: amplifier.trigger,
              duration: amplifier.duration,
              perStackPercent: amplifier.perStackPercent,
              threshold: amplifier.threshold,
              maxStacks: amplifier.maxStacks,
            }
          : null,
      });
    }

    return {
      version,
      error,
      artifacts: {
        total: artifacts.length,
        lunarisCount,
        effectTextAvailable: artifacts.filter((a) => a.effectTextAvailable).length,
        needsEffectText: artifacts.filter((a) => a.needsEffectText).length,
        parsedEffects: totalEffects,
        sets,
      },
      summary: {
        statusCounts,
        setsWithStacks,
        setsWithConditions,
        setsWithCooldowns,
      },
      curatedWeaponPassives: WEAPON_PASSIVES.map((w) => ({
        id: w.id,
        passiveName: w.passiveName,
        stats: w.value,
        stacks: w.stacks?.hasStacks ? { maximumStacks: w.stacks.maximumStacks } : null,
        condition: w.conditionInfo?.type ?? null,
        cooldown: w.cooldown?.seconds ?? null,
        duration: w.durationInfo?.seconds ?? null,
        trigger: w.trigger ?? null,
        parseStatus: w.parseStatus ?? "manually_verified",
      })),
    };
  },
  ["effect-coverage-v1"],
  { revalidate: 86400 }
);

export async function GET() {
  const report = await getCoverage();
  return Response.json(
    {
      ...report,
      fetchedAt: new Date().toISOString(),
      source:
        "universal effect engine coverage — artifact sets parsed by lib/effect-parser, curated weapon passives from lib/team",
    },
    {
      headers: {
        "Cache-Control": "s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}