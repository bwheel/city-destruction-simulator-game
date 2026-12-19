// Per-level state (§11.5): score, meter, combo, selected weapon, catastrophe charge.
import type { LevelDef, LevelId } from '../data/levels';
import type { Family } from '../data/materials';
import { comboMultiplier, meterCredit, points, registerBreak, type ComboState } from '../logic/scoring';

export class LevelRuntime {
  readonly levelId: LevelId;
  readonly levelNumber: number;
  readonly goal: number;
  elapsed = 0;
  score = 0;
  meter = 0;
  combo: ComboState = { count: 0, lastBreakAt: -99 };
  selectedFamily: Family = 'laser';
  catastropheCharge: Record<string, number> = {};
  /** seconds each catastrophe has been sitting ready (for the hint) */
  readySince: Record<string, number> = {};
  unlockedDuringLevel: string[] = [];
  meterFull = false;
  bonusRemaining = 0;
  breaks = 0;
  /** time of the last successful hit (idle helper) */
  lastSuccessAt = 0;
  /** repeated mismatch tracking for the "Try blue!" voice */
  mismatchStreak = { objectMaterial: '', count: 0 };
  /** lifetime score at level start (for the results screen) */
  readonly lifetimeAtStart: number;

  constructor(readonly def: LevelDef, lifetimeAtStart: number) {
    this.levelId = def.id;
    this.levelNumber = def.index;
    this.goal = def.goal;
    this.lifetimeAtStart = lifetimeAtStart;
  }

  registerBreak(maxHp: number): { points: number; meter: number; chain: number; multiplier: number } {
    const chain = registerBreak(this.combo, this.elapsed);
    const pts = points(maxHp, this.levelNumber, chain);
    const credit = meterCredit(maxHp, this.levelNumber);
    this.score += pts;
    this.meter += credit;
    this.breaks += 1;
    this.lastSuccessAt = this.elapsed;
    return { points: pts, meter: credit, chain, multiplier: comboMultiplier(chain) };
  }

  get meterFraction(): number {
    return Math.min(1, this.meter / this.goal);
  }
}

export interface LevelSummary {
  levelId: LevelId;
  score: number;
  meter: number;
  goal: number;
  stars: 0 | 1 | 2 | 3;
  newBest: boolean;
  firstCompletion: boolean;
  unlocks: string[];
  rescueReward: string | null;
  nextLevel: LevelId | null;
  finale: boolean;
  /** lifetime ★ before and after this level (results: Next Toy ring, §9.3) */
  lifetimeBefore: number;
  lifetimeAfter: number;
}
