/* Generic effect-state control — rendered from an ActiveBuff's stack /
 * condition metadata, never from the effect's identity. A row with
 * `stacks.maximumStacks = 5` shows chips 0..5; a row whose condition is a
 * named state gets a toggle for that state. Everything here is data-driven:
 * new artifacts/weapons with stack or state metadata get the same controls
 * with no new code.
 */

import type { EffectRuntimeState } from "@/lib/effect-state";
import type { ActiveBuff } from "@/lib/team";

export function EffectStateControl({
  buff,
  state,
  onState,
  accent = "var(--genshin-gold)",
}: {
  buff: ActiveBuff;
  state: EffectRuntimeState | undefined;
  onState: (id: string, next: EffectRuntimeState) => void;
  accent?: string;
}) {
  const stacks = buff.stacks;
  const cond = buff.conditionInfo;
  const isState = cond?.type === "state";
  const current = state?.stacks ?? 0;

  if (!stacks?.hasStacks && !isState && !buff.trigger && !buff.cooldown && !buff.durationInfo) {
    return null;
  }

  const metaBits: string[] = [];
  if (buff.trigger) metaBits.push(buff.trigger);
  if (buff.durationInfo) {
    let d = `for ${buff.durationInfo.seconds}s`;
    if (buff.durationInfo.extension) {
      d += ` (+${buff.durationInfo.extension.perTrigger}s on ${buff.durationInfo.extension.trigger.toLowerCase()}, max +${buff.durationInfo.extension.maxExtension}s)`;
    }
    if (buff.durationInfo.pauseWhileOffField) d += " · off-field pause";
    metaBits.push(d);
  }
  if (buff.cooldown) metaBits.push(`every ${buff.cooldown.seconds}s`);
  if (stacks?.refresh) metaBits.push("refresh on gain");
  if (stacks?.persistsOnSwap) metaBits.push("persists on swap");
  if (stacks?.persistsOffField) metaBits.push("builds off-field");

  const setStacks = (n: number) => {
    onState(buff.id, { ...(state ?? { stacks: 0, flags: {} }), stacks: n });
  };
  const toggleState = () => {
    if (!isState || !cond) return;
    const label = cond.label;
    const flags = { ...(state?.flags ?? {}), [label]: !(state?.flags?.[label]) };
    onState(buff.id, { stacks: state?.stacks ?? 0, flags });
  };

  return (
    <div className="px-4 pb-3 -mt-1 border border-t-0 border-theme-border-light bg-theme-bg-secondary/30">
      {stacks?.hasStacks && (
        <div className="flex items-center gap-1.5 flex-wrap pt-2.5">
          <span className="text-[9px] tracking-[0.2em] uppercase text-theme-text-muted mr-1">
            Stacks
          </span>
          {Array.from({ length: stacks.maximumStacks + 1 }, (_, n) => (
            <button
              key={n}
              type="button"
              onClick={() => setStacks(n)}
              title={
                n === stacks.maximumStacks
                  ? `${n} (max)${stacks.perStackPercent !== undefined ? ` · +${stacks.perStackPercent}% of base value each` : ""}`
                  : undefined
              }
              className={`px-2 py-0.5 text-[10px] tabular-nums border transition cursor-pointer ${
                current === n
                  ? "text-theme-text border-current"
                  : "border-theme-border text-theme-text-muted hover:text-theme-text"
              }`}
              style={current === n ? { borderColor: accent, color: accent } : undefined}
            >
              {n}
            </button>
          ))}
          {stacks.maximumStacks > 0 && stacks.perStackPercent !== undefined && (
            <span className="text-[9px] text-theme-text-muted ml-1">
              +{stacks.perStackPercent}% of base value per stack
            </span>
          )}
          {stacks.maximumStacks > 0 && stacks.perStack !== undefined && (
            <span className="text-[9px] text-theme-text-muted ml-1">
              +{stacks.perStack} per stack
            </span>
          )}
        </div>
      )}

      {isState && cond && (
        <div className="flex items-center gap-2 flex-wrap pt-2.5">
          <button
            type="button"
            onClick={toggleState}
            className={`px-2 py-0.5 text-[9px] tracking-widest uppercase border transition cursor-pointer ${
              state?.flags?.[cond.label]
                ? "border-current text-theme-text"
                : "border-theme-border text-theme-text-muted hover:text-theme-text"
            }`}
            style={state?.flags?.[cond.label] ? { borderColor: accent, color: accent } : undefined}
          >
            {cond.label}
            {cond.multiplier !== undefined && ` ×${cond.multiplier}`}
          </button>
          <span className="text-[9px] text-theme-text-muted">
            {state?.flags?.[cond.label]
              ? "active — value boosted"
              : "inactive — base value"}
          </span>
        </div>
      )}

      {metaBits.length > 0 && (
        <p className="text-[9px] text-theme-text-muted pt-2 leading-relaxed">
          {metaBits.join(" · ")}
        </p>
      )}
      {buff.parseStatus === "manually_verified" && (
        <p className="text-[9px] text-theme-text-muted/70 pt-1">
          manually verified — not present in the data provider
        </p>
      )}
    </div>
  );
}