// §6.6 cosmetics. Pure data.

export type TrainPaint = 'red' | 'blue' | 'rainbow' | 'gold';
export type CursorSkin = 'crosshair' | 'crane-hook' | 'ufo' | 'dino-claw';
export type RocketSkin = 'default' | 'dino';
export type LaserSkin = 'default' | 'star';

export type CosmeticSlot = 'trainPaint' | 'cursor' | 'rocketSkin' | 'laserSkin';

export interface CosmeticDef {
  id: string;
  name: string;
  slot: CosmeticSlot;
  value: string;
  /** null = available from the start */
  unlockId: string | null;
  color: string;
}

export const COSMETICS: readonly CosmeticDef[] = [
  { id: 'paint_red', name: 'Classic Red', slot: 'trainPaint', value: 'red', unlockId: null, color: '#E63946' },
  { id: 'paint_blue', name: 'Ocean Blue', slot: 'trainPaint', value: 'blue', unlockId: 'paint_blue', color: '#1D7FE0' },
  { id: 'paint_rainbow', name: 'Rainbow', slot: 'trainPaint', value: 'rainbow', unlockId: 'paint_rainbow', color: '#A78BFA' },
  { id: 'paint_gold', name: 'Gold', slot: 'trainPaint', value: 'gold', unlockId: 'paint_gold', color: '#FFD700' },
  { id: 'cursor_crosshair', name: 'Crosshair', slot: 'cursor', value: 'crosshair', unlockId: null, color: '#1E2A4A' },
  { id: 'cursor_hook', name: 'Crane Hook', slot: 'cursor', value: 'crane-hook', unlockId: 'cursor_hook', color: '#FFD23F' },
  { id: 'cursor_ufo', name: 'UFO', slot: 'cursor', value: 'ufo', unlockId: 'cursor_ufo', color: '#2EC4B6' },
  { id: 'cursor_claw', name: 'Dino Claw', slot: 'cursor', value: 'dino-claw', unlockId: 'cursor_claw', color: '#84CC16' },
  { id: 'skin_rocket_default', name: 'Foam Rockets', slot: 'rocketSkin', value: 'default', unlockId: null, color: '#B8C2CC' },
  { id: 'skin_dino_rockets', name: 'Dino Rockets', slot: 'rocketSkin', value: 'dino', unlockId: 'skin_dino_rockets', color: '#4ADE80' },
  { id: 'skin_laser_default', name: 'Heat Ray', slot: 'laserSkin', value: 'default', unlockId: null, color: '#FF8C1A' },
  { id: 'skin_star_zapper', name: 'Star Zapper', slot: 'laserSkin', value: 'star', unlockId: 'skin_star_zapper', color: '#FFD23F' },
];

/** Paint colours for toy trains. Rainbow cycles through these per painted part. */
export const TRAIN_PAINT_COLORS: Record<TrainPaint, readonly string[]> = {
  red: ['#E63946'],
  blue: ['#1D7FE0'],
  rainbow: ['#E63946', '#FF8C1A', '#FFD23F', '#4ADE80', '#60A5FA', '#A78BFA'],
  gold: ['#FFD700'],
};
