// §4.1–4.2 effectiveness matrix, power gating and applyDamage. Pure functions.
import { FAMILY_BEATS, type Family, type ObjectMaterial } from '../data/materials';
import { DEBRIS_CRUSH_MAX, DEBRIS_CRUSH_POWER } from '../data/tuning';

export type DamageSourceKind = 'weapon' | 'catastrophe' | 'debris';

export interface DamageSource {
  kind: DamageSourceKind;
  /** weapons only */
  family?: Family;
  power: number;
  damage: number;
}

/** 'cracked' means stage ≥ 1 (§5.3): still standing and targetable. */
export type ObjectState = 'intact' | 'cracked' | 'toppling' | 'broken';

export interface DamageTarget {
  material: ObjectMaterial;
  minPower: number;
  hp: number;
  maxHp: number;
  state: ObjectState;
  /** damage stages before the break (0–3) */
  stages: number;
  /** stages reached so far (0 = untouched look) */
  stage: number;
}

export type DamageOutcome =
  | 'damaged' // took damage, still standing
  | 'broken' // reached 0 HP
  | 'mismatch' // wrong weapon for the material: boing
  | 'locked' // power too low: padlock
  | 'protected' // good guys: gold shimmer
  | 'immune' // scenery: nothing happens
  | 'ignored'; // already broken / toppling

export interface DamageResult {
  outcome: DamageOutcome;
  amount: number;
  /** stage before and after this hit; a big hit can skip stages (stageTo − stageFrom > 1) */
  stageFrom: number;
  stageTo: number;
}

/**
 * Stage for the remaining HP: stage k is reached once HP drops *below* 1 − k/(stages + 1) of max
 * (1 stage: below 50%; 2: below 67% / 33%; 3: below 75% / 50% / 25%). Clamped to 0..stages.
 */
export function stageForHp(hp: number, maxHp: number, stages: number): number {
  if (stages <= 0 || maxHp <= 0) return 0;
  const k = Math.ceil((1 - hp / maxHp) * (stages + 1) - 1e-9) - 1;
  return Math.max(0, Math.min(stages, k));
}

/** Does this weapon family beat this material? Catastrophes and debris are handled separately. */
export function effective(family: Family, material: ObjectMaterial): boolean {
  if (material === 'protected' || material === 'scenery') return false;
  if (material === 'basic') return true;
  return FAMILY_BEATS[family] === material;
}

/** What would this source do to this target (no mutation)? */
export function previewDamage(source: DamageSource, target: DamageTarget): { outcome: DamageOutcome; amount: number } {
  if (target.material === 'protected') return { outcome: 'protected', amount: 0 };
  if (target.material === 'scenery') return { outcome: 'immune', amount: 0 };
  if (target.state === 'broken' || target.state === 'toppling') return { outcome: 'ignored', amount: 0 };
  if (source.kind === 'weapon') {
    if (!source.family || !effective(source.family, target.material)) return { outcome: 'mismatch', amount: 0 };
  }
  const power = source.kind === 'debris' ? DEBRIS_CRUSH_POWER : source.power;
  if (power < target.minPower) return { outcome: 'locked', amount: 0 };
  let amount = source.damage;
  if (source.kind === 'debris') amount = Math.min(amount, DEBRIS_CRUSH_MAX);
  amount = Math.max(0, amount);
  const left = target.hp - amount;
  return { outcome: left <= 0 ? 'broken' : 'damaged', amount: Math.min(amount, target.hp) };
}

/** The single damage function (§4.3): mutates hp/state and reports what happened. */
export function applyDamage(source: DamageSource, target: DamageTarget): DamageResult {
  const { outcome, amount } = previewDamage(source, target);
  const stageFrom = target.stage;
  if (outcome !== 'damaged' && outcome !== 'broken') return { outcome, amount: 0, stageFrom, stageTo: stageFrom };
  target.hp = Math.max(0, target.hp - amount);
  if (target.hp <= 0) {
    target.state = 'broken';
    return { outcome, amount, stageFrom, stageTo: stageFrom };
  }
  const next = Math.max(stageFrom, stageForHp(target.hp, target.maxHp, target.stages));
  target.stage = next;
  if (next >= 1) target.state = 'cracked';
  return { outcome, amount, stageFrom, stageTo: next };
}

/** Cursor state for hovering an object with a family selected (§2 step 1). */
export type CursorState = 'ok' | 'swap' | 'locked' | 'protected' | 'none';

export function cursorStateFor(family: Family, power: number, target: DamageTarget | null): CursorState {
  if (!target || target.material === 'scenery') return 'none';
  if (target.material === 'protected') return 'protected';
  if (target.state === 'broken' || target.state === 'toppling') return 'none';
  if (!effective(family, target.material)) return 'swap';
  if (power < target.minPower) return 'locked';
  return 'ok';
}
