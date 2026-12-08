import { CHAIN_SETTINGS, chainDef, type ChainId, type ChainStats } from '../config/chains';

const round = (v: number): number => Math.round(v * 100) / 100;

/** Stats of a chain at a level (1 = base). Upgrades follow the growth declared in CHAINS. */
export function chainStats(id: ChainId, level: number): ChainStats {
  const def = chainDef(id);
  const l = Math.min(Math.max(1, Math.floor(level)), def.maxLevel) - 1;
  const at = (key: keyof ChainStats): number => def.base[key] * (1 + def.growth[key] * l);
  return {
    power: round(at('power')),
    range: round(at('range')),
    cooldown: round(Math.max(CHAIN_SETTINGS.minCooldown, at('cooldown'))),
    duration: round(at('duration')),
  };
}

/** Coins needed to go from `level` to `level + 1`, or null at the maximum level. */
export function upgradeCost(id: ChainId, level: number): number | null {
  const def = chainDef(id);
  if (level >= def.maxLevel) return null;
  return def.upgradeCosts[level - 1] ?? null;
}
