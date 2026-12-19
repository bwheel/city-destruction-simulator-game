// §6.3–6.5 unlocks from score, level unlocking, guarantee check. Pure functions.
import { archetype, hpFor } from '../data/archetypes';
import { CATASTROPHE_LIST, type CatastropheDef } from '../data/catastrophes';
import { LEVELS, LEVEL_IDS, type LevelId } from '../data/levels';
import { FAMILY_BEATS, FAMILY_ORDER, type Family, type ObjectMaterial } from '../data/materials';
import { UNLOCKS, type UnlockDef } from '../data/unlocks';
import { WEAPON_LIST, type WeaponDef } from '../data/weapons';
import { meterCredit } from './scoring';

/** Every unlock reached at this lifetime score (thresholds inclusive). */
export function unlocksAt(score: number): UnlockDef[] {
  return UNLOCKS.filter((u) => u.at <= score);
}

/** Unlocks crossed when the score moves from `prev` to `next`. */
export function unlocksBetween(prev: number, next: number): UnlockDef[] {
  return UNLOCKS.filter((u) => u.at > prev && u.at <= next);
}

/** The next unlock at this lifetime score, and how far along the way to it we are (0–1, from the previous threshold). */
export function nextUnlock(lifetime: number): { def: UnlockDef; fraction: number; from: number } | null {
  let from = 0;
  for (const u of UNLOCKS) {
    if (u.at > lifetime) {
      const span = Math.max(1, u.at - from);
      return { def: u, from, fraction: Math.max(0, Math.min(1, (lifetime - from) / span)) };
    }
    from = u.at;
  }
  return null;
}

/** How close a lifetime score is to one threshold (0–1), for padlock rings on locked items. */
export function progressTo(at: number, lifetime: number): number {
  if (at <= 0) return 1;
  return Math.max(0, Math.min(1, lifetime / at));
}

export interface UnlockStep {
  /** the unlock this segment of the ring heads toward */
  id: string;
  from: number;
  to: number;
  /** the ring filled: this unlock was reached */
  reached: boolean;
}

/**
 * Results screen (§9.3): the Next Toy ring animation from `before` to `after` points, as one segment per unlock.
 * Each crossed threshold fills the ring to 1 and bursts; the last segment stops part-way to the next unlock.
 */
export function unlockSteps(before: number, after: number): UnlockStep[] {
  const steps: UnlockStep[] = [];
  let cur = before;
  for (let guard = 0; guard < UNLOCKS.length + 1; guard++) {
    const n = nextUnlock(cur);
    if (!n) break;
    if (n.def.at <= after) {
      steps.push({ id: n.def.id, from: n.fraction, to: 1, reached: true });
      cur = n.def.at;
    } else {
      const end = nextUnlock(after);
      steps.push({ id: n.def.id, from: n.fraction, to: end ? end.fraction : 1, reached: false });
      break;
    }
  }
  return steps;
}

/** Derived unlocks (§10): recompute from score, then union with what was stored. Never removes anything. */
export function deriveUnlocked(score: number, stored: readonly string[]): string[] {
  const set = new Set(stored);
  for (const u of unlocksAt(score)) set.add(u.id);
  // keep table order for the known ids, then anything unknown that was stored
  const ordered = UNLOCKS.filter((u) => set.has(u.id)).map((u) => u.id);
  for (const id of stored) if (!ordered.includes(id)) ordered.push(id);
  return ordered;
}

/** Best unlocked weapon of a family (tiers replace each other on the button). */
export function bestWeapon(family: Family, unlocked: ReadonlySet<string>): WeaponDef | null {
  let best: WeaponDef | null = null;
  for (const w of WEAPON_LIST) {
    if (w.family === family && unlocked.has(w.id) && (!best || w.tier > best.tier)) best = w;
  }
  return best;
}

export function unlockedFamilies(unlocked: ReadonlySet<string>): Family[] {
  return FAMILY_ORDER.filter((f) => bestWeapon(f, unlocked) !== null);
}

export function unlockedCatastrophes(unlocked: ReadonlySet<string>): CatastropheDef[] {
  return CATASTROPHE_LIST.filter((c) => unlocked.has(c.id));
}

/** Does family `f` beat this material? Basic toys are beaten by every family. */
function familyBeats(f: Family, material: ObjectMaterial): boolean {
  return material === 'basic' || FAMILY_BEATS[f] === material;
}

/** Can anything unlocked break an object of this material and minPower? */
export function breakableWith(material: ObjectMaterial, minPower: number, unlocked: ReadonlySet<string>): boolean {
  return weaponFor(material, minPower, unlocked) !== null || (material !== 'protected' && material !== 'scenery' && unlockedCatastrophes(unlocked).some((c) => c.power >= minPower));
}

/**
 * Which of the player's *weapons* (not catastrophes) breaks it? Used by hints.
 * For basic toys any family works, so `prefer` (the selected family) wins when it can, and hints never ask for a pointless swap.
 */
export function weaponFor(material: ObjectMaterial, minPower: number, unlocked: ReadonlySet<string>, prefer?: Family): Family | null {
  if (material === 'protected' || material === 'scenery') return null;
  if (prefer && familyBeats(prefer, material) && (bestWeapon(prefer, unlocked)?.power ?? 0) >= minPower) return prefer;
  for (const f of FAMILY_ORDER) {
    const w = bestWeapon(f, unlocked);
    if (w && familyBeats(f, material) && w.power >= minPower) return f;
  }
  return null;
}

/** Lifetime score guaranteed at the start of level L (1-based): Σ goal(1..L−1). */
export function guaranteedScoreAtStart(levelNumber: number): number {
  let sum = 0;
  for (let i = 0; i < levelNumber - 1; i++) sum += LEVELS[i]!.goal;
  return sum;
}

/** §6.3 availableValue: meter credit of every object breakable with the items guaranteed at level start. */
export function availableValue(archetypeIds: readonly string[], levelNumber: number): number {
  const unlocked = new Set(unlocksAt(guaranteedScoreAtStart(levelNumber)).map((u) => u.id));
  let total = 0;
  for (const id of archetypeIds) {
    const def = archetype(id);
    if (breakableWith(def.material, def.minPower, unlocked)) total += meterCredit(hpFor(def), levelNumber);
  }
  return total;
}

export interface LevelProgress {
  unlocked: boolean;
  completed: boolean;
  bestScore: number;
  stars: 0 | 1 | 2 | 3;
  plays: number;
}

/** Record a finished level: best score, stars, completion, and unlock the next level. */
export function completeLevel(
  levels: Record<LevelId, LevelProgress>,
  id: LevelId,
  score: number,
  stars: 0 | 1 | 2 | 3,
): { newBest: boolean; firstCompletion: boolean; nextLevel: LevelId | null } {
  const entry = levels[id];
  const firstCompletion = !entry.completed;
  const newBest = score > entry.bestScore;
  entry.completed = true;
  entry.bestScore = Math.max(entry.bestScore, score);
  entry.stars = Math.max(entry.stars, stars) as 0 | 1 | 2 | 3;
  const idx = LEVEL_IDS.indexOf(id);
  const nextLevel = LEVEL_IDS[idx + 1] ?? null;
  if (nextLevel) levels[nextLevel].unlocked = true;
  return { newBest, firstCompletion, nextLevel };
}
