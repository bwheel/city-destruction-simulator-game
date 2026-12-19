// Actors: catastrophes and rescue vehicles (original toy designs, no faces, no brands).
import { PALETTE as P } from '../../render/palette';
import type { Builder, BuildOpts, Kit } from './kit';
import { wood_engine, wood_traincar } from './vehicles';

const HALF_PI = Math.PI / 2;

// ---------- catastrophes ----------

export const ufo: Builder = (k) => {
  k.cyl('plain', P.teal, [9, 1.2, 9], [0, 0, 0]);
  k.cone('plain', P.teal, [9, 1.4, 9], [0, -1.2, 0], { r: [Math.PI, 0, 0] });
  k.cyl('metal', P.metal[2], [6, 0.6, 6], [0, 0.8, 0]);
  k.sphere('glass', P.glass[1], [4.6, 4, 4.6], [0, 1.4, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.sphere('glow', P.accents[i % 5]!, [0.7, 0.7, 0.7], [Math.sin(a) * 4.4, 0, Math.cos(a) * 4.4], { tag: 'rim' });
  }
  k.sphere('glow', P.accents[1], [1.6, 0.6, 1.6], [0, -1.9, 0]);
};

/** Wind-up dinosaur (faces +Z). Tagged parts animate: legL, legR, tail, key, head. */
export const dino: Builder = (k) => {
  const g = P.lime;
  const dark = '#65A30D';
  k.box('plain', g, [3.2, 3, 5.4], [0, 4.4, 0]);
  k.box('plain', '#BEF264', [2.4, 2, 4], [0, 3.6, 0.6]);
  k.box('plain', g, [2.4, 2.4, 2.6], [0, 6.6, 3.2], { tag: 'head' });
  k.box('plain', g, [2.2, 1.2, 2.4], [0, 5.6, 4.6], { tag: 'head' });
  k.box('plain', P.white, [2.25, 0.25, 0.3], [0, 5.9, 5.7], { tag: 'head' });
  k.box('plain', P.dark, [0.4, 0.4, 0.4], [0.9, 7.2, 4.1], { tag: 'head' });
  k.box('plain', P.dark, [0.4, 0.4, 0.4], [-0.9, 7.2, 4.1], { tag: 'head' });
  for (const [x, tag] of [[-1.1, 'legL'], [1.1, 'legR']] as const) {
    k.box('plain', dark, [1.3, 3.2, 1.6], [x, 1.8, 0], { tag });
    k.box('plain', dark, [1.6, 0.6, 2.2], [x, 0.3, 0.4], { tag });
  }
  for (const x of [-1.7, 1.7]) k.box('plain', dark, [0.5, 1.6, 0.6], [x, 4.2, 2.2]);
  k.box('plain', g, [2, 1.8, 3.4], [0, 4.6, -3.6], { tag: 'tail' });
  k.box('plain', g, [1.2, 1.1, 3], [0, 4.2, -6.4], { tag: 'tail' });
  for (let i = 0; i < 5; i++) {
    k.wedge('plain', P.orange, [0.4, 1.2, 1.1], [0, 6.4 - i * 0.25, 1.8 - i * 1.3], { r: [0, 0, 0] });
  }
  k.cyl('metal', P.metal[2], [0.4, 1.6, 0.4], [0, 6.4, -1.6], { tag: 'key' });
  k.box('metal', P.metal[0], [2.4, 1, 0.25], [0, 7.4, -1.6], { tag: 'key' });
};

/** The giant runaway train is built at 2× by the system; here just one gold-trimmed engine + cars. */
export const runaway_engine: Builder = (k, o: BuildOpts) => {
  wood_engine(k, { paint: o.paint ?? ['#E63946'] });
  k.box('plain', P.shieldGold, [2.1, 0.2, 4.5], [0, 0.9, 0], { noCollide: true });
};
export const runaway_car: Builder = (k, o: BuildOpts) => wood_traincar(k, { paint: o.paint ?? ['#FFD700'] });

export const meteor: Builder = (k) => {
  k.sphere('plain', P.purple, [2.4, 2.2, 2.4], [0, 0, 0]);
  k.sphere('plain', '#8B5CF6', [1.4, 1.2, 1.4], [0.8, 0.5, 0.3]);
  k.sphere('plain', '#6D28D9', [1.2, 1.2, 1.2], [-0.7, -0.4, 0.5]);
  k.sphere('glow', P.accents[1], [0.6, 0.6, 0.6], [0.3, 0.9, -0.6]);
};

/**
 * Mixer Bot: every part carries a truck pose (p, r) and a robot pose (stored in `tag` order).
 * The truck pose is the normal part; the robot pose lives in MIXER_ROBOT_POSE by index.
 */
export const mixer_bot: Builder = (k) => {
  const O = P.orange;
  const T = P.teal;
  // 0 chassis → hips
  k.box('plain', T, [2.6, 0.7, 5.4], [0, 1, 0]);
  // 1 cab → chest top / shoulders
  k.box('plain', O, [2.5, 1.8, 1.5], [0, 2.2, 2]);
  // 2 drum → chest
  k.cyl('plain', P.white, [2.3, 3, 2.3], [0, 2.6, -0.8], { r: [HALF_PI - 0.25, 0, 0], tag: 'drum' });
  // 3,4 drum stripes
  k.cyl('plain', O, [2.35, 0.4, 2.35], [0, 2.6, -0.3], { r: [HALF_PI - 0.25, 0, 0], tag: 'drum' });
  k.cyl('plain', T, [2.35, 0.4, 2.35], [0, 2.6, -1.3], { r: [HALF_PI - 0.25, 0, 0], tag: 'drum' });
  // 5,6 side panels → arms
  k.box('plain', O, [0.4, 1.2, 3], [1.4, 1.6, -0.6]);
  k.box('plain', O, [0.4, 1.2, 3], [-1.4, 1.6, -0.6]);
  // 7,8 wheels front → fists/forearm wheels
  k.wheel(1.3, 0.6, 1.8, 1.2, 0.5);
  k.wheel(-1.3, 0.6, 1.8, 1.2, 0.5);
  // 9,10 wheels rear → feet
  k.wheel(1.3, 0.6, -1.8, 1.2, 0.5);
  k.wheel(-1.3, 0.6, -1.8, 1.2, 0.5);
  // 11,12 legs (hidden under the chassis in truck mode)
  k.box('plain', T, [1, 0.5, 1.2], [0.7, 0.9, -1.8]);
  k.box('plain', T, [1, 0.5, 1.2], [-0.7, 0.9, -1.8]);
  // 13 visor (glowing bar, no face)
  k.box('glow', P.teal, [1.8, 0.3, 0.1], [0, 2.4, 2.76]);
  // 14 head block (cab roof)
  k.box('plain', T, [2.2, 0.4, 1.3], [0, 3.25, 2]);
};

type Pose = { p: [number, number, number]; r?: [number, number, number] };
/** Robot-mode pose per mixer_bot part index (in order of creation above). */
export const MIXER_ROBOT_POSE: Pose[] = [
  { p: [0, 7.2, 0] }, // hips
  { p: [0, 11.6, 0], r: [0, 0, 0] }, // shoulders
  { p: [0, 9.4, 0.2], r: [0, 0, 0] }, // chest drum (upright)
  { p: [0, 10.2, 0.2], r: [0, 0, 0] },
  { p: [0, 8.6, 0.2], r: [0, 0, 0] },
  { p: [2.4, 9.6, 0.4], r: [0, 0, 0] }, // arms
  { p: [-2.4, 9.6, 0.4], r: [0, 0, 0] },
  { p: [2.4, 7.6, 1.2], r: [0, 0, HALF_PI] }, // forearm wheels / fists
  { p: [-2.4, 7.6, 1.2], r: [0, 0, HALF_PI] },
  { p: [1, 0.6, 0.6], r: [0, 0, HALF_PI] }, // feet
  { p: [-1, 0.6, 0.6], r: [0, 0, HALF_PI] },
  { p: [1, 3.8, 0], r: [HALF_PI, 0, 0] }, // legs (stretched by scale in system)
  { p: [-1, 3.8, 0], r: [HALF_PI, 0, 0] },
  { p: [0, 13.2, 0.75] }, // visor
  { p: [0, 13.2, 0] }, // head
];
/** Robot-mode scale per part (legs grow). */
export const MIXER_ROBOT_SCALE: Array<[number, number, number]> = MIXER_ROBOT_POSE.map((_, i) => {
  if (i === 11 || i === 12) return [1.1, 5.6, 1.4];
  if (i === 14) return [2.2, 1.8, 1.3];
  if (i === 5 || i === 6) return [1, 1.2, 1];
  return [1, 1, 1];
});

// ---------- rescue vehicles ----------

function lights(k: Kit, y: number, z: number, a: string, b: string): void {
  k.box('glow', a, [0.5, 0.3, 0.4], [-0.45, y, z], { tag: 'sirenA' });
  k.box('glow', b, [0.5, 0.3, 0.4], [0.45, y, z], { tag: 'sirenB' });
}

export const fire_engine: Builder = (k) => {
  k.box('plain', P.fireRed, [2.3, 1.6, 6], [0, 1.4, 0]);
  k.box('plain', P.fireRed, [2.3, 1.2, 1.8], [0, 2.8, 2]);
  k.box('plain', P.glass[2], [2, 0.6, 0.1], [0, 2.9, 2.92]);
  k.box('plain', P.white, [2.35, 0.25, 6.05], [0, 1.6, 0]);
  k.box('plain', P.metal[2], [0.8, 0.3, 4.6], [0, 2.4, -0.8], { r: [0.08, 0, 0] });
  k.box('plain', P.metal[1], [0.9, 0.15, 4.6], [0, 2.6, -0.8], { tag: 'ladder' });
  k.cyl('plain', P.shieldGold, [0.4, 1, 0.4], [0.7, 2.6, -2.6], { tag: 'nozzle' });
  lights(k, 3.55, 2, P.fireRed, P.accents[1]);
  for (const z of [-2, 2]) for (const x of [-1.1, 1.1]) k.wheel(x, 0.55, z, 1.1, 0.45);
};

export const police_car: Builder = (k) => {
  k.box('plain', P.white, [1.8, 0.8, 3.4], [0, 0.8, 0]);
  k.box('plain', P.policeBlue, [1.85, 0.3, 3.45], [0, 0.85, 0]);
  k.box('plain', P.policeBlue, [1.5, 0.7, 1.7], [0, 1.55, -0.2]);
  k.box('plain', P.glass[2], [1.52, 0.4, 0.1], [0, 1.6, 0.66]);
  lights(k, 2.05, -0.2, P.fireRed, P.policeBlue);
  for (const z of [-1.1, 1.1]) for (const x of [-0.9, 0.9]) k.wheel(x, 0.45, z, 0.9, 0.4);
};

export const tow_truck: Builder = (k) => {
  k.box('plain', P.accents[1], [2.2, 1.6, 2], [0, 1.6, 1.6]);
  k.box('plain', P.glass[2], [1.9, 0.6, 0.1], [0, 2, 2.62]);
  k.box('plain', P.metal[1], [2.2, 0.6, 5], [0, 0.9, 0]);
  k.box('plain', P.accents[0], [0.4, 0.4, 3], [0, 2.4, -1.4], { r: [0.5, 0, 0] });
  k.cyl('plain', P.dark, [0.08, 1.4, 0.08], [0, 2.4, -2.8]);
  k.box('plain', P.metal[2], [0.5, 0.4, 0.2], [0, 1.6, -2.8]);
  lights(k, 2.55, 1.6, P.accents[1], P.orange);
  for (const z of [-1.6, 1.6]) for (const x of [-1.1, 1.1]) k.wheel(x, 0.55, z, 1.1, 0.45);
};

export const helicopter: Builder = (k) => {
  k.sphere('plain', P.fireRed, [2.6, 2.4, 3.6], [0, 0, 0]);
  k.sphere('glass', P.glass[1], [2, 1.6, 1.6], [0, 0.3, 1.2]);
  k.box('plain', P.fireRed, [0.5, 0.6, 4.4], [0, 0.4, -3.4]);
  k.box('plain', P.white, [0.2, 1.4, 0.9], [0, 1, -5.5], { tag: 'tailrotor' });
  k.box('plain', P.dark, [0.2, 0.2, 9], [0, 1.6, 0], { tag: 'rotor' });
  k.box('plain', P.dark, [9, 0.2, 0.2], [0, 1.6, 0], { tag: 'rotor' });
  for (const x of [-1, 1]) k.box('plain', P.dark, [0.15, 0.15, 3.4], [x, -1.5, 0]);
  k.box('plain', P.white, [2.65, 0.4, 0.5], [0, 0, 0]);
  lights(k, 1.2, 0.5, P.fireRed, P.white);
};

export const crane_truck: Builder = (k) => {
  k.box('plain', P.accents[1], [2.4, 1, 6.4], [0, 1, 0]);
  k.box('plain', P.accents[1], [2.3, 1.5, 1.6], [0, 2.2, 2.4]);
  k.box('plain', P.glass[2], [2, 0.6, 0.1], [0, 2.4, 3.22]);
  k.box('plain', P.fireRed, [1.6, 1, 1.8], [0, 2, -1.2]);
  k.box('plain', P.fireRed, [0.6, 0.6, 7], [0, 4.4, 0.4], { r: [-0.6, 0, 0], tag: 'boom' });
  k.cyl('plain', P.dark, [0.06, 2.4, 0.06], [0, 4.6, 3.4], { tag: 'boom' });
  lights(k, 3.1, 2.4, P.accents[1], P.orange);
  for (const z of [-2.2, 0, 2.2]) for (const x of [-1.2, 1.2]) k.wheel(x, 0.55, z, 1.1, 0.45);
};

export const space_rover: Builder = (k) => {
  k.box('plain', P.white, [2.6, 1, 4.6], [0, 1.4, 0]);
  k.sphere('glass', P.glass[1], [2.2, 1.6, 2], [0, 2.2, 0.8]);
  k.box('plain', P.orange, [2.65, 0.3, 4.65], [0, 1.5, 0]);
  for (const x of [-1.4, 1.4]) k.cyl('plain', P.accents[3], [1, 2.4, 1], [x * 0.6, 0.5, 2.8], { r: [0, 0, HALF_PI], tag: 'brush' });
  lights(k, 3, 0.8, P.teal, P.orange);
  for (const z of [-1.6, 0, 1.6]) for (const x of [-1.4, 1.4]) k.wheel(x, 0.6, z, 1.2, 0.5, P.dark);
};

/** Helper Bot in truck form: a ladder truck. The rescue sequence swaps to helper_bot_robot when it waves. */
export const helper_bot: Builder = (k) => {
  k.box('plain', P.accents[2], [2.3, 1.5, 5.6], [0, 1.3, 0]);
  k.box('plain', P.accents[2], [2.2, 1.2, 1.6], [0, 2.6, 2]);
  k.box('glow', P.teal, [1.8, 0.3, 0.1], [0, 2.8, 2.82]);
  k.box('plain', P.white, [0.9, 0.2, 4.4], [0, 2.3, -0.8]);
  lights(k, 3.35, 2, P.accents[2], P.white);
  for (const z of [-1.9, 1.9]) for (const x of [-1.1, 1.1]) k.wheel(x, 0.55, z, 1.1, 0.45);
};

export const helper_bot_robot: Builder = (k) => {
  const G = P.accents[2];
  for (const x of [-0.7, 0.7]) k.box('plain', G, [0.9, 3, 1], [x, 1.5, 0]);
  k.box('plain', G, [2.6, 2.6, 1.6], [0, 4.3, 0]);
  k.box('plain', P.white, [2.65, 0.4, 1.65], [0, 4, 0]);
  k.box('plain', G, [1.8, 1.4, 1.4], [0, 6.3, 0]);
  k.box('glow', P.teal, [1.4, 0.3, 0.1], [0, 6.4, 0.72]);
  k.box('plain', G, [0.7, 2.4, 0.7], [-1.7, 4.2, 0]);
  k.box('plain', G, [0.7, 2.4, 0.7], [1.7, 5.4, 0], { tag: 'wave', r: [0, 0, 2.6] });
  k.wheel(-1.7, 2.8, 0, 0.9, 0.4);
};

export const RESCUE_BUILDERS: Record<string, Builder> = {
  'fire-engine': fire_engine,
  'police-car': police_car,
  'tow-truck': tow_truck,
  helicopter,
  'crane-truck': crane_truck,
  'space-rover': space_rover,
  'helper-bot': helper_bot,
};
