import { describe, expect, it } from 'vitest';
import { decideHint } from './hints';

const cands = [
  { id: 1, material: 'glass' as const, minPower: 1, broken: false, dist2: 1, maxHp: 40 },
  { id: 2, material: 'wood' as const, minPower: 1, broken: false, dist2: 50, maxHp: 40 },
  { id: 3, material: 'wood' as const, minPower: 2, broken: false, dist2: 0, maxHp: 640 },
];

describe('hints', () => {
  it('waits until idle', () => {
    expect(decideHint({ idleS: 3, readyCatastrophes: [], candidates: cands, unlocked: new Set(['laser1']) }).target).toBeNull();
  });
  it('points at the nearest target the weapons can break', () => {
    const h = decideHint({ idleS: 11, readyCatastrophes: [], candidates: cands, unlocked: new Set(['laser1']) });
    expect(h.target).toEqual({ objectId: 2, family: 'laser' });
    const h2 = decideHint({ idleS: 11, readyCatastrophes: [], candidates: cands, unlocked: new Set(['laser1', 'rail1']) });
    expect(h2.target).toEqual({ objectId: 1, family: 'rail' });
  });
  it('wiggles a catastrophe that has been ready for 25 s', () => {
    const h = decideHint({ idleS: 0, readyCatastrophes: [{ id: 'cat_ufo', readyForS: 26 }], candidates: [], unlocked: new Set() });
    expect(h.catastropheId).toBe('cat_ufo');
  });
});
