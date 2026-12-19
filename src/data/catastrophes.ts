// §4.4 catastrophes table. Pure data.

export type CatastropheId = 'cat_ufo' | 'cat_dino' | 'cat_train' | 'cat_meteor' | 'cat_robot';
export type Placement = 'anywhere' | 'ground-heading' | 'track' | 'road' | 'circle';

export interface CatastropheDef {
  id: CatastropheId;
  name: string;
  unlockAt: number;
  power: 2 | 3 | 4;
  durationS: number;
  rechargeS: number;
  placement: Placement;
  /** radius of the ghost preview ring */
  ghostRadius: number;
  /** how far a track/road drop may be from the nearest track/road */
  snapM: number;
  color: string;
}

export const CATASTROPHES: Record<CatastropheId, CatastropheDef> = {
  cat_ufo: { id: 'cat_ufo', name: 'UFO Grabber', unlockAt: 1200, power: 2, durationS: 14, rechargeS: 45, placement: 'anywhere', ghostRadius: 6, snapM: 0, color: '#2EC4B6' },
  cat_dino: { id: 'cat_dino', name: 'Stomper', unlockAt: 2200, power: 2, durationS: 20, rechargeS: 45, placement: 'ground-heading', ghostRadius: 5, snapM: 0, color: '#84CC16' },
  cat_train: { id: 'cat_train', name: 'Runaway Train', unlockAt: 6000, power: 2, durationS: 12, rechargeS: 40, placement: 'track', ghostRadius: 3, snapM: 6, color: '#E63946' },
  cat_meteor: { id: 'cat_meteor', name: 'Meteor Shower', unlockAt: 19000, power: 3, durationS: 6, rechargeS: 50, placement: 'circle', ghostRadius: 15, snapM: 0, color: '#A78BFA' },
  cat_robot: { id: 'cat_robot', name: 'Mixer Bot', unlockAt: 30000, power: 4, durationS: 22, rechargeS: 60, placement: 'road', ghostRadius: 4, snapM: 30, color: '#FF8C1A' },
};

export const CATASTROPHE_LIST: readonly CatastropheDef[] = Object.values(CATASTROPHES);

/** Tuning for each catastrophe's behaviour (§4.4 "Damage" and "Area" columns). */
export const UFO = { followSpeed: 9, height: 30, holdHeight: 25, beamRadius: 6, holdS: 2, fallDamage: 400, landSplash: 100, landSplashRadius: 3, maxHeld: 6, liftS: 1.4 } as const;
export const DINO = { walkSpeed: 3.2, stompEveryS: 0.8, stompDamage: 100, stompRadius: 5, tailDamage: 60, tailRadius: 4, turnRate: 1.2 } as const;
export const RUNAWAY_TRAIN = { speed: 22, hitDamage: 60, hitHalfWidth: 2 + 1.6, cars: 3, scale: 2 } as const;
export const METEOR = { count: 20, damage: 120, radius: 3, areaRadius: 15, fallS: 0.9, craterS: 5 } as const;
export const MIXER_BOT = { truckS: 6, transformS: 3, truckSpeed: 11, ramDamage: 200, ramRadius: 3.2, stompDamage: 300, stompRadius: 6, stompEveryS: 1.0, punchDamage: 1000, walkSpeed: 4.5, reach: 5 } as const;
