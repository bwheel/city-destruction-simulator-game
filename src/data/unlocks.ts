// §6.4 the unified unlock table (automatic, by lifetime score). Pure data.
import { CATASTROPHES, type CatastropheId } from './catastrophes';
import { WEAPONS, type WeaponId } from './weapons';

export type UnlockType = 'weapon' | 'catastrophe' | 'cosmetic';

export interface UnlockDef {
  id: string;
  at: number;
  type: UnlockType;
  name: string;
  /** spoken on the unlock card (≤ 3 words, from the §8.6 list) */
  voice: string;
}

const w = (id: WeaponId, voice: string): UnlockDef => ({ id, at: WEAPONS[id].unlockAt, type: 'weapon', name: WEAPONS[id].name, voice });
const c = (id: CatastropheId): UnlockDef => ({ id, at: CATASTROPHES[id].unlockAt, type: 'catastrophe', name: CATASTROPHES[id].name, voice: 'Super!' });
const k = (id: string, at: number, name: string): UnlockDef => ({ id, at, type: 'cosmetic', name, voice: 'Wow!' });

export const UNLOCKS: readonly UnlockDef[] = [
  w('laser1', 'New zapper!'),
  k('paint_blue', 300, 'Ocean Blue train paint'),
  w('rail1', 'New bolt!'),
  c('cat_ufo'),
  c('cat_dino'),
  w('rocket1', 'New rocket!'),
  w('laser2', 'New zapper!'),
  c('cat_train'),
  k('cursor_hook', 7000, 'Crane Hook cursor'),
  k('skin_dino_rockets', 8000, 'Dino Rockets'),
  w('rail2', 'New bolt!'),
  w('rocket2', 'New rocket!'),
  k('paint_rainbow', 16000, 'Rainbow train paint'),
  c('cat_meteor'),
  k('cursor_ufo', 24000, 'UFO cursor'),
  c('cat_robot'),
  k('cursor_claw', 38000, 'Dino Claw cursor'),
  w('laser3', 'New zapper!'),
  w('rail3', 'New bolt!'),
  k('skin_star_zapper', 70000, 'Star Zapper'),
  w('rocket3', 'New rocket!'),
  k('paint_gold', 100000, 'Gold train paint'),
];

export function unlockDef(id: string): UnlockDef | undefined {
  return UNLOCKS.find((u) => u.id === id);
}
