import { describe, expect, it } from 'vitest';
import { comboAlive, comboMultiplier, levelMultiplier, meterCredit, points, registerBreak, starsFor } from './scoring';

describe('scoring', () => {
  it('level multiplier is 2^(L−1)', () => {
    expect([1, 2, 3, 4, 5].map(levelMultiplier)).toEqual([1, 2, 4, 8, 16]);
  });
  it('combo brackets', () => {
    expect([1, 4, 5, 9, 10, 19, 20, 50].map(comboMultiplier)).toEqual([1, 1, 2, 2, 3, 3, 5, 5]);
  });
  it('points use level and combo; examples from §6.2', () => {
    expect(points(40, 1, 1)).toBe(40);
    expect(points(10, 1, 5)).toBe(20);
    expect(points(40, 3, 1)).toBe(160);
    expect(points(640, 3, 1)).toBe(2560);
    expect(points(160, 4, 10)).toBe(3840);
    expect(points(2560, 5, 1)).toBe(40960);
  });
  it('meter credit ignores the combo', () => {
    expect(meterCredit(40, 2)).toBe(80);
  });
  it('combo times out after exactly 1.5 s', () => {
    const c = { count: 0, lastBreakAt: 0 };
    expect(registerBreak(c, 10)).toBe(1);
    expect(registerBreak(c, 11.5)).toBe(2); // exactly 1.5 s still chains
    expect(comboAlive(c, 13)).toBe(true);
    expect(comboAlive(c, 13.01)).toBe(false);
    expect(registerBreak(c, 13.01)).toBe(1);
  });
  it('stars', () => {
    expect(starsFor(5000, 799, 800)).toBe(0);
    expect(starsFor(800, 800, 800)).toBe(1);
    expect(starsFor(1199, 900, 800)).toBe(1);
    expect(starsFor(1200, 900, 800)).toBe(2);
    expect(starsFor(1760, 900, 800)).toBe(3);
  });
});
