import { describe, expect, it } from 'vitest';
import { build, hasBuilder } from '../city/builders';
import { allPaletteColors } from '../render/palette';
import { ARCHETYPES, hpForSize } from './archetypes';
import { CATASTROPHES } from './catastrophes';
import { COSMETICS } from './cosmetics';
import { LEVELS } from './levels';
import { RESCUE_VEHICLES } from './rescue';
import { UNLOCKS } from './unlocks';
import { WEAPONS } from './weapons';

const HEX = /^#[0-9A-Fa-f]{6}$/;

describe('data integrity', () => {
  it('HP per size class', () => {
    expect(['tiny', 'small', 'medium', 'large', 'huge', 'mega'].map((s) => hpForSize(s as never))).toEqual([5, 10, 40, 160, 640, 2560]);
  });
  it('weapon damage ×4 per tier', () => {
    expect([WEAPONS.laser1.damage, WEAPONS.laser2.damage, WEAPONS.laser3.damage]).toEqual([8, 32, 128]);
    expect([WEAPONS.rocket1.damage, WEAPONS.rail3.damage]).toEqual([10, 240]);
  });
  it('every archetype referenced by levels exists and has a builder', () => {
    for (const l of LEVELS) {
      const ids = [
        ...Object.keys(l.archetypeWeights),
        ...Object.keys(l.smallWeights),
        ...l.landmarks.map((x) => x.archetype),
        ...Object.keys(l.vehicleCounts.cars),
        ...Object.keys(l.vehicleCounts.site),
        ...l.vehicleCounts.trains.flatMap((t) => [t.engine, t.car]),
        ...Object.keys(l.streetFurniture),
      ];
      for (const id of ids) {
        expect(ARCHETYPES[id], `${l.id}: ${id}`).toBeDefined();
        expect(hasBuilder(id), `builder ${id}`).toBe(true);
      }
    }
  });
  it('every archetype builds parts', () => {
    for (const id of Object.keys(ARCHETYPES)) expect(build(id, 1).parts.length, id).toBeGreaterThan(0);
  });
  it('every unlock id resolves to an item', () => {
    const cosmeticIds = new Set(COSMETICS.map((c) => c.unlockId));
    for (const u of UNLOCKS) {
      const ok = u.id in WEAPONS || u.id in CATASTROPHES || cosmeticIds.has(u.id);
      expect(ok, u.id).toBe(true);
    }
    for (const c of COSMETICS) if (c.unlockId) expect(UNLOCKS.some((u) => u.id === c.unlockId), c.id).toBe(true);
  });
  it('rescue rewards exist', () => {
    for (const l of LEVELS) expect(RESCUE_VEHICLES.some((v) => v.id === l.rescueReward)).toBe(true);
  });
  it('all hex colours valid', () => {
    for (const c of allPaletteColors()) expect(c).toMatch(HEX);
    for (const c of COSMETICS) expect(c.color).toMatch(HEX);
    for (const l of LEVELS) for (const c of Object.values(l.palette)) expect(c).toMatch(HEX);
    for (const c of Object.values(CATASTROPHES)) expect(c.color).toMatch(HEX);
  });
});
