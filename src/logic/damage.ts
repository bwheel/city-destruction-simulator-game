// §4.1–4.2 effectiveness matrix, power gating and applyDamage. Pure functions.
import { FAMILY_BEATS, type Family, type ObjectMaterial } from '../data/materials';
import { CRACKED_THRESHOLD, DEBRIS_CRUSH_MAX, DEBRIS_CRUSH_POWER } from '../data/tuning';

export type DamageSourceKind = 'weapon' | 'catastrophe' | 'debris';

export interface DamageSource {
  kind: DamageSourceKind;
  /** weapons only */
  family?: Family;
  power: number;
  damage: number;
}

export type ObjectState = 'intact' | 'cracked' | 'toppling' | 'broken';

export interface DamageTarget {
  material: ObjectMaterial;
  minPower: number;
  hp: number;
  maxHp: number;
  state: ObjectState;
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
  /** crossed the cracked threshold with this hit */
  crackedNow: boolean;
}

/** Does this weapon family beat this material? Catastrophes and debris are handled separately. */
export function effective(family: Family, material: ObjectMaterial): boolean {
  if (material === 'protected' || material === 'scenery') return false;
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
  if (outcome !== 'damaged' && outcome !== 'broken') return { outcome, amount: 0, crackedNow: false };
  const wasCracked = target.state === 'cracked';
  target.hp = Math.max(0, target.hp - amount);
  let crackedNow = false;
  if (target.hp <= 0) {
    target.state = 'broken';
  } else if (!wasCracked && target.hp < target.maxHp * CRACKED_THRESHOLD) {
    target.state = 'cracked';
    crackedNow = true;
  }
  return { outcome, amount, crackedNow };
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
