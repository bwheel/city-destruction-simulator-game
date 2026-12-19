import { describe, expect, it } from 'vitest';
import { build } from '../city/builders';
import { ARCHETYPES, stagesFor } from '../data/archetypes';
import { STAGE_CORE_VOLUME_FRACTION } from '../data/tuning';
import { assignStages, type StagePart } from './stages';

const box = (y: number, size: number, tag?: string): StagePart => ({ p: [0, y, 0], s: [size, size, size], ...(tag ? { tag } : {}) });
const vol = (p: StagePart): number => p.s[0] * p.s[1] * p.s[2];

describe('assignStages (§5.3)', () => {
  const parts: StagePart[] = [box(1, 4), box(4, 1), box(5, 0.8), box(6, 0.5), box(3, 0.6, 'arm'), box(2.5, 1.2), box(7, 0.3)];

  it('is deterministic', () => {
    expect(assignStages(parts, 3)).toEqual(assignStages(parts, 3));
  });
  it('no stages: everything stays for the break', () => {
    expect(assignStages(parts, 0)).toEqual(parts.map(() => 0));
  });
  it('never peels tagged (animation) parts', () => {
    const st = assignStages(parts, 3);
    expect(st[4]).toBe(0);
  });
  it('keeps at least the core volume for the break', () => {
    for (const n of [1, 2, 3]) {
      const st = assignStages(parts, n);
      const total = parts.reduce((s, p) => s + vol(p), 0);
      const kept = parts.reduce((s, p, i) => s + (st[i] === 0 ? vol(p) : 0), 0);
      expect(kept).toBeGreaterThanOrEqual(total * STAGE_CORE_VOLUME_FRACTION);
      expect(Math.max(...st)).toBeLessThanOrEqual(n);
    }
  });
  it('puts top parts before lower ones', () => {
    const st = assignStages(parts, 3);
    // top (y=7) peels first, the lowest peelable part last
    expect(st[6]).toBe(1);
    const peeled = parts.map((p, i) => ({ top: p.p[1] + p.s[1] / 2, s: st[i]! })).filter((x) => x.s > 0);
    for (const a of peeled) for (const b of peeled) if (a.top > b.top) expect(a.s).toBeLessThanOrEqual(b.s);
  });
  it('uses hand-tuned builder stages, clamped to the stage count', () => {
    const tuned: StagePart[] = [{ ...box(1, 3), stage: 0 }, { ...box(4, 1), stage: 3 }, box(5, 1), { ...box(2, 1, 'bed'), stage: 2 }];
    expect(assignStages(tuned, 3)).toEqual([0, 3, 0, 0]);
    expect(assignStages(tuned, 2)).toEqual([0, 2, 0, 0]);
  });
  it('every staged archetype peels something at its first stage', () => {
    for (const def of Object.values(ARCHETYPES)) {
      const n = stagesFor(def);
      if (n === 0 || def.material === 'protected') continue;
      const st = assignStages(build(def.id, 7).parts, n);
      expect(st.some((s) => s >= 1), def.id).toBe(true);
    }
  });
});
