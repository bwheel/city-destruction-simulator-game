// §9.2 hint decision logic. Pure functions.
import type { Family, ObjectMaterial } from '../data/materials';
import { CATASTROPHE_HINT_S, HINT_IDLE_S } from '../data/tuning';
import { weaponFor } from './progression';

export interface HintCandidate {
  id: number;
  material: ObjectMaterial;
  minPower: number;
  broken: boolean;
  /** squared distance from the view centre (smaller is better) */
  dist2: number;
  /** prefer bigger things for the first-click arrow */
  maxHp: number;
}

export interface HintDecision {
  /** idle helper: point at this object and pulse this weapon */
  target: { objectId: number; family: Family } | null;
  /** a catastrophe that has been ready for a while: wiggle its button harder */
  catastropheId: string | null;
}

export interface HintInput {
  idleS: number;
  readyCatastrophes: ReadonlyArray<{ id: string; readyForS: number }>;
  candidates: readonly HintCandidate[];
  unlocked: ReadonlySet<string>;
  /** the selected family: basic toys keep it */
  prefer?: Family;
}

/** Nearest target the player's weapons can break (ties broken by size). */
export function pickHintTarget(candidates: readonly HintCandidate[], unlocked: ReadonlySet<string>, preferBig = false, prefer?: Family): { id: number; family: Family } | null {
  let best: HintCandidate | null = null;
  let bestFamily: Family | null = null;
  for (const c of candidates) {
    if (c.broken) continue;
    const fam = weaponFor(c.material, c.minPower, unlocked, prefer);
    if (!fam) continue;
    const score = preferBig ? c.dist2 / Math.max(1, c.maxHp) : c.dist2;
    const bestScore = best ? (preferBig ? best.dist2 / Math.max(1, best.maxHp) : best.dist2) : Infinity;
    if (score < bestScore) {
      best = c;
      bestFamily = fam;
    }
  }
  return best && bestFamily ? { id: best.id, family: bestFamily } : null;
}

export function decideHint(input: HintInput): HintDecision {
  const waiting = input.readyCatastrophes.find((c) => c.readyForS >= CATASTROPHE_HINT_S);
  let target: HintDecision['target'] = null;
  if (input.idleS >= HINT_IDLE_S) {
    const t = pickHintTarget(input.candidates, input.unlocked, false, input.prefer);
    if (t) target = { objectId: t.id, family: t.family };
  }
  return { target, catastropheId: waiting ? waiting.id : null };
}
