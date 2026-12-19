// §6.1 points, combo, meter and stars. Pure functions.
import { COMBO_BRACKETS, COMBO_WINDOW_S, LEVEL_MULTIPLIER_BASE, STAR_FACTORS } from '../data/tuning';

/** 2^(L−1) for level number L (1-based). */
export function levelMultiplier(levelNumber: number): number {
  return LEVEL_MULTIPLIER_BASE ** (levelNumber - 1);
}

export function comboMultiplier(chain: number): number {
  let mult = 1;
  for (const [min, m] of COMBO_BRACKETS) if (chain >= min) mult = m;
  return mult;
}

export function points(maxHp: number, levelNumber: number, chain: number): number {
  return maxHp * levelMultiplier(levelNumber) * comboMultiplier(chain);
}

/** Meter credit ignores the combo so goals stay predictable. */
export function meterCredit(maxHp: number, levelNumber: number): number {
  return maxHp * levelMultiplier(levelNumber);
}

export interface ComboState {
  count: number;
  lastBreakAt: number;
}

/** Register a break at time `now` (seconds). Returns the new chain length. */
export function registerBreak(combo: ComboState, now: number): number {
  if (combo.count > 0 && now - combo.lastBreakAt <= COMBO_WINDOW_S) combo.count += 1;
  else combo.count = 1;
  combo.lastBreakAt = now;
  return combo.count;
}

/** Is the chain still alive at time `now`? */
export function comboAlive(combo: ComboState, now: number): boolean {
  return combo.count > 0 && now - combo.lastBreakAt <= COMBO_WINDOW_S;
}

/** ★ meter full; ★★ score ≥ 1.5 × goal; ★★★ score ≥ 2.2 × goal. */
export function starsFor(score: number, meter: number, goal: number): 0 | 1 | 2 | 3 {
  if (meter < goal) return 0;
  if (score >= Math.round(goal * STAR_FACTORS[2])) return 3;
  if (score >= Math.round(goal * STAR_FACTORS[1])) return 2;
  return 1;
}
