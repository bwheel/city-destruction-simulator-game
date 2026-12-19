import { describe, expect, it } from 'vitest';
import { archetype } from '../data/archetypes';
import { LEVELS } from '../data/levels';
import { MATERIAL_MIX_TOLERANCE } from '../data/tuning';
import { generateCity, materialMix, rectsOverlap } from './CityGenerator';
import { isConnected } from './roadGraph';

describe('CityGenerator', () => {
  for (const def of LEVELS) {
    describe(def.name, () => {
      const layout = generateCity(def);
      it('same seed → identical layout', () => {
        const again = generateCity(def);
        expect(JSON.stringify(again.objects)).toBe(JSON.stringify(layout.objects));
        expect(again.scenery.length).toBe(layout.scenery.length);
      });
      it('object count within ±10% of the level spec', () => {
        const n = layout.objects.filter((o) => archetype(o.archetype).material !== 'protected').length;
        expect(n).toBeGreaterThanOrEqual(def.targetObjects * 0.9);
        expect(n).toBeLessThanOrEqual(def.targetObjects * 1.1);
      });
      it('no overlapping footprints', () => {
        const f = layout.footprints;
        for (let i = 0; i < f.length; i++) {
          for (let j = i + 1; j < f.length; j++) {
            if (rectsOverlap(f[i]!, f[j]!, 0.02)) {
              throw new Error(`${layout.objects[f[i]!.object]!.archetype} overlaps ${layout.objects[f[j]!.object]!.archetype}`);
            }
          }
        }
      });
      it('road graph connected', () => {
        expect(isConnected(layout.roads)).toBe(true);
      });
      it('track loops closed', () => {
        for (const t of layout.tracks) {
          const n = t.xs.length;
          expect(Math.hypot(t.xs[0]! - t.xs[n - 1]!, t.zs[0]! - t.zs[n - 1]!)).toBeLessThan(2);
          expect(t.length).toBeGreaterThan(50);
        }
      });
      it('fire and police stations present', () => {
        const a = layout.objects.map((o) => o.archetype);
        expect(a).toContain('fire_station');
        expect(a).toContain('police_station');
      });
      it('places every landmark', () => {
        const a = layout.objects.map((o) => o.archetype);
        for (const lm of def.landmarks) {
          const n = a.filter((x) => x === lm.archetype).length;
          expect(n, lm.archetype).toBeGreaterThanOrEqual(1);
        }
      });
    });
  }

  describe('§7 material mix (share of meter value)', () => {
    const mixes = LEVELS.map((def) => materialMix(generateCity(def)));
    LEVELS.forEach((def, i) => {
      it(`${def.name}: [basic, wood, glass, metal] within ±${MATERIAL_MIX_TOLERANCE} of ${def.materialMix.join('/')}`, () => {
        const m = mixes[i]!;
        m.forEach((pct, k) => expect(Math.abs(pct - def.materialMix[k]!), `${['basic', 'wood', 'glass', 'metal'][k]} ${pct.toFixed(1)}%`).toBeLessThanOrEqual(MATERIAL_MIX_TOLERANCE));
      });
    });
    it('the restricted share goes up every level', () => {
      const restricted = mixes.map((m) => 100 - m[0]);
      for (let i = 1; i < restricted.length; i++) expect(restricted[i]!).toBeGreaterThan(restricted[i - 1]!);
      const targets = LEVELS.map((d) => 100 - d.materialMix[0]);
      for (let i = 1; i < targets.length; i++) expect(targets[i]!).toBeGreaterThan(targets[i - 1]!);
    });
  });
});
