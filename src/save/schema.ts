// §10 save data format (version 1), defaults and validation. Pure.
import { LEVEL_IDS, type LevelId } from '../data/levels';
import { STARTING_FLEET } from '../data/rescue';
import type { CursorSkin, LaserSkin, RocketSkin, TrainPaint } from '../data/cosmetics';
import type { Family } from '../data/materials';

export type Quality = 'auto' | 'low' | 'medium' | 'high';

export interface LevelSave {
  unlocked: boolean;
  completed: boolean;
  bestScore: number;
  stars: 0 | 1 | 2 | 3;
  plays: number;
}

export interface SaveDataV1 {
  version: 1;
  createdAt: string;
  updatedAt: string;
  lifetimeScore: number;
  currentLevel: LevelId;
  levels: Record<LevelId, LevelSave>;
  unlocked: string[];
  celebrated: string[];
  rescueFleet: string[];
  equipped: {
    trainPaint: TrainPaint;
    cursor: CursorSkin;
    rocketSkin: RocketSkin;
    laserSkin: LaserSkin;
  };
  settings: {
    master: number;
    music: number;
    sfx: number;
    voice: boolean;
    screenShake: boolean;
    quality: Quality;
  };
  tutorial: {
    firstBreak: boolean;
    meterExplained: boolean;
    firstLock: boolean;
    firstMismatch: boolean;
    firstDrag: boolean;
    seenFamilies: Family[];
  };
}

export function defaultSave(now = new Date(), voiceAvailable = false): SaveDataV1 {
  const iso = now.toISOString();
  const levels = {} as Record<LevelId, LevelSave>;
  LEVEL_IDS.forEach((id, i) => {
    levels[id] = { unlocked: i === 0, completed: false, bestScore: 0, stars: 0, plays: 0 };
  });
  return {
    version: 1,
    createdAt: iso,
    updatedAt: iso,
    lifetimeScore: 0,
    currentLevel: 'train-town',
    levels,
    unlocked: ['laser1'],
    celebrated: ['laser1'],
    rescueFleet: [...STARTING_FLEET],
    equipped: { trainPaint: 'red', cursor: 'crosshair', rocketSkin: 'default', laserSkin: 'default' },
    settings: { master: 0.8, music: 0.4, sfx: 0.9, voice: voiceAvailable, screenShake: true, quality: 'auto' },
    tutorial: { firstBreak: false, meterExplained: false, firstLock: false, firstMismatch: false, firstDrag: false, seenFamilies: ['laser'] },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const unit = (v: unknown): boolean => isNum(v) && v >= 0 && v <= 1;
const oneOf = <T extends string>(v: unknown, opts: readonly T[]): v is T => typeof v === 'string' && (opts as readonly string[]).includes(v);

/** Strict structural validation. Returns a list of problems (empty = valid). */
export function validate(data: unknown): string[] {
  const errs: string[] = [];
  if (!isObj(data)) return ['not an object'];
  if (data.version !== 1) errs.push('version');
  if (typeof data.createdAt !== 'string') errs.push('createdAt');
  if (typeof data.updatedAt !== 'string') errs.push('updatedAt');
  if (!isNum(data.lifetimeScore) || data.lifetimeScore < 0) errs.push('lifetimeScore');
  if (!oneOf(data.currentLevel, LEVEL_IDS)) errs.push('currentLevel');
  if (!isObj(data.levels)) errs.push('levels');
  else {
    for (const id of LEVEL_IDS) {
      const l = data.levels[id];
      if (!isObj(l) || !isBool(l.unlocked) || !isBool(l.completed) || !isNum(l.bestScore) || !isNum(l.plays) || ![0, 1, 2, 3].includes(l.stars as number)) {
        errs.push(`levels.${id}`);
      }
    }
  }
  if (!isStrArr(data.unlocked)) errs.push('unlocked');
  if (!isStrArr(data.celebrated)) errs.push('celebrated');
  if (!isStrArr(data.rescueFleet)) errs.push('rescueFleet');
  const eq = data.equipped;
  if (
    !isObj(eq) ||
    !oneOf(eq.trainPaint, ['red', 'blue', 'rainbow', 'gold'] as const) ||
    !oneOf(eq.cursor, ['crosshair', 'crane-hook', 'ufo', 'dino-claw'] as const) ||
    !oneOf(eq.rocketSkin, ['default', 'dino'] as const) ||
    !oneOf(eq.laserSkin, ['default', 'star'] as const)
  ) {
    errs.push('equipped');
  }
  const st = data.settings;
  if (
    !isObj(st) ||
    !unit(st.master) ||
    !unit(st.music) ||
    !unit(st.sfx) ||
    !isBool(st.voice) ||
    !isBool(st.screenShake) ||
    !oneOf(st.quality, ['auto', 'low', 'medium', 'high'] as const)
  ) {
    errs.push('settings');
  }
  const t = data.tutorial;
  if (
    !isObj(t) ||
    !isBool(t.firstBreak) ||
    !isBool(t.meterExplained) ||
    !isBool(t.firstLock) ||
    !isBool(t.firstMismatch) ||
    !isBool(t.firstDrag) ||
    !Array.isArray(t.seenFamilies) ||
    !t.seenFamilies.every((f) => oneOf(f, ['laser', 'rail', 'rocket'] as const))
  ) {
    errs.push('tutorial');
  }
  return errs;
}

export function isValidSave(data: unknown): data is SaveDataV1 {
  return validate(data).length === 0;
}
