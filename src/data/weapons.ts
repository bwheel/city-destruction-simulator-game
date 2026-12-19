// §4.3 weapons table. Pure data.
import type { Family } from './materials';
import { FAMILY_BASE_DAMAGE, TIER_DAMAGE_FACTOR } from './tuning';

export type WeaponId =
  | 'laser1' | 'laser2' | 'laser3'
  | 'rail1' | 'rail2' | 'rail3'
  | 'rocket1' | 'rocket2' | 'rocket3';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  family: Family;
  tier: 1 | 2 | 3;
  unlockAt: number;
  power: 1 | 2 | 3;
  damage: number;
  /** shots (or volleys) per second while the button is held */
  rate: number;
  /** laser: hit radius. rail: beam width. rocket: splash radius */
  radius: number;
  /** rail only: how many objects a bolt passes through (Infinity = all) */
  pierce: number;
  /** rail2: parallel bolts. rocket3: rockets per volley */
  count: number;
  /** rocket3: spread radius of the volley */
  spread: number;
}

function dmg(family: Family, tier: number): number {
  return FAMILY_BASE_DAMAGE[family] * TIER_DAMAGE_FACTOR ** (tier - 1);
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  laser1: { id: 'laser1', name: 'Ray Zapper', family: 'laser', tier: 1, unlockAt: 0, power: 1, damage: dmg('laser', 1), rate: 5, radius: 1, pierce: 1, count: 1, spread: 0 },
  laser2: { id: 'laser2', name: 'Wide Zapper', family: 'laser', tier: 2, unlockAt: 4500, power: 2, damage: dmg('laser', 2), rate: 5, radius: 2, pierce: 1, count: 1, spread: 0 },
  laser3: { id: 'laser3', name: 'Rainbow Beam', family: 'laser', tier: 3, unlockAt: 45000, power: 3, damage: dmg('laser', 3), rate: 5, radius: 3, pierce: 1, count: 1, spread: 0 },
  rail1: { id: 'rail1', name: 'Zip Bolt', family: 'rail', tier: 1, unlockAt: 800, power: 1, damage: dmg('rail', 1), rate: 2, radius: 0.5, pierce: 2, count: 1, spread: 0 },
  rail2: { id: 'rail2', name: 'Double Bolt', family: 'rail', tier: 2, unlockAt: 9500, power: 2, damage: dmg('rail', 2), rate: 2, radius: 0.8, pierce: 3, count: 2, spread: 0 },
  rail3: { id: 'rail3', name: 'Mega Bolt', family: 'rail', tier: 3, unlockAt: 58000, power: 3, damage: dmg('rail', 3), rate: 2, radius: 2, pierce: Infinity, count: 1, spread: 0 },
  rocket1: { id: 'rocket1', name: 'Foam Rocket', family: 'rocket', tier: 1, unlockAt: 3000, power: 1, damage: dmg('rocket', 1), rate: 3, radius: 2.5, pierce: 1, count: 1, spread: 0 },
  rocket2: { id: 'rocket2', name: 'Big Rocket', family: 'rocket', tier: 2, unlockAt: 13000, power: 2, damage: dmg('rocket', 2), rate: 2.5, radius: 4, pierce: 1, count: 1, spread: 0 },
  rocket3: { id: 'rocket3', name: 'Rocket Swarm', family: 'rocket', tier: 3, unlockAt: 80000, power: 3, damage: dmg('rocket', 3), rate: 1.2, radius: 4, pierce: 1, count: 5, spread: 6 },
};

export const WEAPON_LIST: readonly WeaponDef[] = Object.values(WEAPONS);

export function weaponsOfFamily(family: Family): WeaponDef[] {
  return WEAPON_LIST.filter((w) => w.family === family).sort((a, b) => a.tier - b.tier);
}

/** voice line when a family first unlocks */
export const FAMILY_UNLOCK_VOICE: Record<Family, string> = {
  laser: 'New zapper!',
  rail: 'New bolt!',
  rocket: 'New rocket!',
};
