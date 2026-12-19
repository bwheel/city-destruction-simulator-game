import { describe, expect, it } from 'vitest';
import { destructibleArchetypes, generateCity } from '../city/CityGenerator';
import { LEVELS, LEVEL_IDS, type LevelId } from '../data/levels';
import { GOAL_MAX_FRACTION_OF_AVAILABLE } from '../data/tuning';
import { UNLOCKS } from '../data/unlocks';
import {
  availableValue,
  bestWeapon,
  breakableWith,
  completeLevel,
  weaponFor,
  deriveUnlocked,
  guaranteedScoreAtStart,
  nextUnlock,
  progressTo,
  unlockSteps,
  unlocksAt,
  unlocksBetween,
  type LevelProgress,
} from './progression';

describe('unlock table', () => {
  it('thresholds strictly increase and ids are unique', () => {
    for (let i = 1; i < UNLOCKS.length; i++) expect(UNLOCKS[i]!.at).toBeGreaterThan(UNLOCKS[i - 1]!.at);
    expect(new Set(UNLOCKS.map((u) => u.id)).size).toBe(UNLOCKS.length);
  });
  it('thresholds are inclusive', () => {
    expect(unlocksAt(799).map((u) => u.id)).not.toContain('rail1');
    expect(unlocksAt(800).map((u) => u.id)).toContain('rail1');
    expect(unlocksBetween(799, 800).map((u) => u.id)).toEqual(['rail1']);
    expect(unlocksBetween(800, 800)).toEqual([]);
  });
  it('gives the right items for many scores', () => {
    const at = (s: number) => new Set(unlocksAt(s).map((u) => u.id));
    expect([...at(0)]).toEqual(['laser1']);
    expect(at(1200).has('cat_ufo')).toBe(true);
    expect(at(3000).has('rocket1')).toBe(true);
    expect(bestWeapon('laser', at(45000))?.id).toBe('laser3');
    expect(bestWeapon('rocket', at(2999))).toBeNull();
    expect(at(100000).size).toBe(UNLOCKS.length);
  });
  it('the needed families arrive by the end of the previous level', () => {
    expect(guaranteedScoreAtStart(1)).toBe(0);
    expect(guaranteedScoreAtStart(2)).toBe(800);
    expect(guaranteedScoreAtStart(3)).toBe(3300);
    expect(guaranteedScoreAtStart(5)).toBe(30300);
    expect(unlocksAt(800).some((u) => u.id === 'rail1')).toBe(true);
    expect(unlocksAt(3300).some((u) => u.id === 'rocket1')).toBe(true);
    expect(unlocksAt(30300).some((u) => u.id === 'cat_robot')).toBe(true);
  });
});

describe('next toy tracker (§9.1)', () => {
  it('names the next unlock and the fraction from the previous threshold', () => {
    const a = nextUnlock(0);
    expect(a?.def.id).toBe('paint_blue');
    expect(a?.fraction).toBe(0);
    expect(nextUnlock(150)?.fraction).toBeCloseTo(0.5);
    const b = nextUnlock(300); // inclusive: paint_blue is already owned
    expect(b?.def.id).toBe('rail1');
    expect(b?.from).toBe(300);
    expect(b?.fraction).toBe(0);
    expect(nextUnlock(550)?.fraction).toBeCloseTo(0.5);
  });
  it('returns null once everything is unlocked', () => {
    expect(nextUnlock(UNLOCKS[UNLOCKS.length - 1]!.at)).toBeNull();
    expect(nextUnlock(10_000_000)).toBeNull();
  });
  it('progressTo is clamped and treats free items as done', () => {
    expect(progressTo(3000, 1500)).toBeCloseTo(0.5);
    expect(progressTo(3000, 9000)).toBe(1);
    expect(progressTo(0, 0)).toBe(1);
  });
  it('unlockSteps fills, bursts and moves on for each crossed threshold', () => {
    expect(unlockSteps(0, 150)).toEqual([{ id: 'paint_blue', from: 0, to: 0.5, reached: false }]);
    const s = unlockSteps(150, 550);
    expect(s.map((x) => [x.id, x.reached])).toEqual([['paint_blue', true], ['rail1', false]]);
    expect(s[0]!.from).toBeCloseTo(0.5);
    expect(s[1]!.from).toBe(0);
    expect(s[1]!.to).toBeCloseTo(0.5);
    expect(unlockSteps(500, 500)).toHaveLength(1);
    expect(unlockSteps(10_000_000, 10_000_001)).toEqual([]);
  });
});

describe('derived unlocks', () => {
  it('union the stored list and never remove', () => {
    const d = deriveUnlocked(1200, ['laser1', 'paint_gold', 'mystery']);
    expect(d).toContain('rail1');
    expect(d).toContain('cat_ufo');
    expect(d).toContain('paint_gold');
    expect(d).toContain('mystery');
  });
});

describe('breakableWith', () => {
  it('uses weapon matches and catastrophe power', () => {
    const s = new Set(['laser1']);
    expect(breakableWith('wood', 1, s)).toBe(true);
    expect(breakableWith('glass', 1, s)).toBe(false);
    expect(breakableWith('wood', 2, s)).toBe(false);
    s.add('cat_ufo');
    expect(breakableWith('metal', 2, s)).toBe(true);
    expect(breakableWith('metal', 3, s)).toBe(false);
    expect(breakableWith('protected', 1, s)).toBe(false);
  });
  it('basic toys break with any unlocked weapon', () => {
    expect(breakableWith('basic', 1, new Set(['laser1']))).toBe(true);
    expect(breakableWith('basic', 1, new Set(['rocket1']))).toBe(true);
    expect(breakableWith('basic', 2, new Set(['laser1']))).toBe(false);
    expect(breakableWith('basic', 1, new Set())).toBe(false);
  });
});

describe('weaponFor', () => {
  it('keeps the selected family for basic toys (no pointless swap)', () => {
    const s = new Set(['laser1', 'rail1', 'rocket1']);
    expect(weaponFor('basic', 1, s, 'rocket')).toBe('rocket');
    expect(weaponFor('basic', 1, s, 'rail')).toBe('rail');
    expect(weaponFor('basic', 1, s)).toBe('laser');
  });
  it('restricted materials still need their family', () => {
    const s = new Set(['laser1', 'rail1', 'rocket1']);
    expect(weaponFor('glass', 1, s, 'rocket')).toBe('rail');
    expect(weaponFor('metal', 1, new Set(['laser1']), 'laser')).toBeNull();
  });
});

describe('level completion', () => {
  it('unlocks the next level and keeps the best', () => {
    const levels = {} as Record<LevelId, LevelProgress>;
    LEVEL_IDS.forEach((id, i) => (levels[id] = { unlocked: i === 0, completed: false, bestScore: 0, stars: 0, plays: 0 }));
    const r = completeLevel(levels, 'train-town', 1000, 1);
    expect(r.firstCompletion).toBe(true);
    expect(levels['dino-park'].unlocked).toBe(true);
    const r2 = completeLevel(levels, 'train-town', 500, 3);
    expect(r2.newBest).toBe(false);
    expect(levels['train-town'].bestScore).toBe(1000);
    expect(levels['train-town'].stars).toBe(3);
  });
});

describe('§6.3 guarantee invariant (generated cities)', () => {
  for (const def of LEVELS) {
    it(`${def.name}: goal ≤ 0.6 × available value`, () => {
      const layout = generateCity(def);
      const value = availableValue(destructibleArchetypes(layout), def.index);
      expect(def.goal).toBeLessThanOrEqual(GOAL_MAX_FRACTION_OF_AVAILABLE * value);
    });
  }
});
