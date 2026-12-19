import { describe, expect, it } from 'vitest';
import type { Family, ObjectMaterial } from '../data/materials';
import { DEBRIS_CRUSH_MAX } from '../data/tuning';
import { applyDamage, cursorStateFor, effective, previewDamage, type DamageTarget } from './damage';

const target = (material: ObjectMaterial, hp = 40, minPower = 1): DamageTarget => ({ material, minPower, hp, maxHp: hp, state: 'intact' });
const weapon = (family: Family, damage = 10, power = 1) => ({ kind: 'weapon' as const, family, damage, power });

describe('effectiveness matrix (all 9 cells)', () => {
  const cases: Array<[Family, ObjectMaterial, boolean]> = [
    ['laser', 'wood', true], ['laser', 'glass', false], ['laser', 'metal', false],
    ['rail', 'wood', false], ['rail', 'glass', true], ['rail', 'metal', false],
    ['rocket', 'wood', false], ['rocket', 'glass', false], ['rocket', 'metal', true],
  ];
  for (const [family, material, ok] of cases) {
    it(`${family} vs ${material} → ${ok ? 'damage' : 'boing'}`, () => {
      expect(effective(family, material)).toBe(ok);
      const t = target(material);
      const r = applyDamage(weapon(family), t);
      expect(r.outcome).toBe(ok ? 'damaged' : 'mismatch');
      expect(t.hp).toBe(ok ? 30 : 40);
    });
  }
});

describe('catastrophes', () => {
  it('hit every material', () => {
    for (const m of ['wood', 'glass', 'metal'] as const) {
      const t = target(m, 40);
      expect(applyDamage({ kind: 'catastrophe', power: 2, damage: 100 }, t).outcome).toBe('broken');
    }
  });
  it('are still power-gated', () => {
    const t = target('metal', 2560, 4);
    expect(applyDamage({ kind: 'catastrophe', power: 3, damage: 1000 }, t).outcome).toBe('locked');
    expect(applyDamage({ kind: 'catastrophe', power: 4, damage: 1000 }, t).outcome).toBe('damaged');
  });
});

describe('power gating boundaries', () => {
  it('power = minPower works', () => {
    expect(applyDamage(weapon('laser', 10, 2), target('wood', 640, 2)).outcome).toBe('damaged');
  });
  it('power < minPower = 0 damage, locked', () => {
    const t = target('wood', 640, 2);
    const r = applyDamage(weapon('laser', 10, 1), t);
    expect(r.outcome).toBe('locked');
    expect(r.amount).toBe(0);
    expect(t.hp).toBe(640);
  });
  it('mismatch is reported before locked', () => {
    expect(previewDamage(weapon('rail', 10, 1), target('wood', 640, 2)).outcome).toBe('mismatch');
  });
});

describe('protected and scenery', () => {
  it('protected objects never take damage', () => {
    const t = target('protected', 160, 4);
    for (const src of [weapon('laser', 999, 3), { kind: 'catastrophe' as const, power: 4, damage: 9999 }, { kind: 'debris' as const, power: 1, damage: 50 }]) {
      expect(applyDamage(src, t).outcome).toBe('protected');
    }
    expect(t.hp).toBe(160);
  });
  it('scenery is immune', () => {
    expect(applyDamage({ kind: 'catastrophe', power: 4, damage: 9999 }, target('scenery')).outcome).toBe('immune');
  });
});

describe('debris crush', () => {
  it('is capped and hits any material', () => {
    for (const m of ['wood', 'glass', 'metal'] as const) {
      const t = target(m, 160);
      const r = applyDamage({ kind: 'debris', power: 1, damage: 500 }, t);
      expect(r.amount).toBe(DEBRIS_CRUSH_MAX);
      expect(t.hp).toBe(160 - DEBRIS_CRUSH_MAX);
    }
  });
  it('cannot crush gated objects', () => {
    expect(applyDamage({ kind: 'debris', power: 1, damage: 20 }, target('wood', 640, 2)).outcome).toBe('locked');
  });
});

describe('cracked threshold at 50%', () => {
  it('cracks only when below half', () => {
    const t = target('wood', 40);
    expect(applyDamage(weapon('laser', 20), t).crackedNow).toBe(false); // exactly 50% is not below
    expect(t.state).toBe('intact');
    const r = applyDamage(weapon('laser', 1), t);
    expect(r.crackedNow).toBe(true);
    expect(t.state).toBe('cracked');
    expect(applyDamage(weapon('laser', 1), t).crackedNow).toBe(false);
  });
  it('breaks at 0 and ignores further hits', () => {
    const t = target('wood', 5);
    expect(applyDamage(weapon('laser', 8), t).outcome).toBe('broken');
    expect(t.state).toBe('broken');
    expect(applyDamage(weapon('laser', 8), t).outcome).toBe('ignored');
  });
});

describe('cursor states', () => {
  it('maps to ok / swap / locked / protected / none', () => {
    expect(cursorStateFor('laser', 1, target('wood'))).toBe('ok');
    expect(cursorStateFor('laser', 1, target('glass'))).toBe('swap');
    expect(cursorStateFor('laser', 1, target('wood', 640, 2))).toBe('locked');
    expect(cursorStateFor('laser', 1, target('protected'))).toBe('protected');
    expect(cursorStateFor('laser', 1, null)).toBe('none');
  });
});
