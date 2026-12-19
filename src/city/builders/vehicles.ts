// Vehicles. Front faces +Z (direction of travel). Origin at ground centre.
import { PALETTE as P } from '../../render/palette';
import { TRAIN_PAINT_COLORS } from '../../data/cosmetics';
import type { Builder, BuildOpts, Kit } from './kit';

const HALF_PI = Math.PI / 2;

function paintOf(o: BuildOpts): readonly string[] {
  return o.paint ?? TRAIN_PAINT_COLORS.red;
}

export const wood_car: Builder = (k) => {
  const body = k.wood();
  k.box('wood', body, [1.6, 0.8, 3], [0, 0.75, 0], { stage: 0 });
  k.box('wood', P.wood[2], [1.4, 0.75, 1.5], [0, 1.5, -0.2], { stage: 1 });
  k.box('plain', k.accent(), [1.65, 0.2, 3.05], [0, 0.9, 0], { noCollide: true });
  for (const z of [-1, 1]) for (const x of [-0.85, 0.85]) k.wheel(x, 0.45, z, 0.9, 0.4);
};

export const metal_car: Builder = (k) => {
  const body = k.metal();
  k.box('metal', body, [1.7, 0.8, 3.1], [0, 0.75, 0], { stage: 0 });
  k.box('metal', P.metal[2], [1.45, 0.7, 1.6], [0, 1.5, -0.25], { stage: 1 });
  k.box('plain', P.glass[2], [1.47, 0.45, 0.1], [0, 1.55, 0.55], { noCollide: true, stage: 1 });
  k.box('plain', k.accent(), [1.75, 0.18, 3.15], [0, 0.95, 0], { noCollide: true });
  k.box('glow', P.accents[1], [0.3, 0.2, 0.1], [0.55, 0.85, 1.56], { noCollide: true });
  k.box('glow', P.accents[1], [0.3, 0.2, 0.1], [-0.55, 0.85, 1.56], { noCollide: true });
  for (const z of [-1, 1]) for (const x of [-0.9, 0.9]) k.wheel(x, 0.45, z, 0.9, 0.4);
};

export const hover_car: Builder = (k) => {
  const body = k.metal();
  k.box('metal', body, [1.7, 0.7, 3.1], [0, 0.6, 0], { stage: 0 });
  k.sphere('glass', P.glass[1], [1.4, 1.1, 1.8], [0, 1.1, -0.2], { stage: 1 });
  k.box('plain', k.accent(), [1.9, 0.2, 2.4], [0, 0.45, 0], { noCollide: true });
  k.box('glow', P.teal, [1.2, 0.1, 2.2], [0, 0.2, 0], { noCollide: true });
  k.box('glow', P.accents[3], [1.2, 0.2, 0.1], [0, 0.65, -1.56], { noCollide: true });
};

export const bus: Builder = (k) => {
  const body = k.metal();
  // stages: 1 the windows, 2 the stripe and a wheel that rolls away
  k.box('metal', body, [2.2, 2.2, 5.8], [0, 1.5, 0], { stage: 0 });
  k.box('plain', P.glass[2], [2.25, 0.7, 4.6], [0, 1.9, -0.3], { noCollide: true, stage: 1 });
  k.box('plain', P.glass[2], [2, 0.9, 0.1], [0, 1.9, 2.91], { noCollide: true, stage: 1 });
  k.box('plain', P.accents[1], [2.25, 0.3, 5.85], [0, 1.05, 0], { noCollide: true, stage: 2 });
  for (const z of [-1.9, 1.9]) for (const x of [-1.05, 1.05]) k.wheel(x, 0.5, z, 1, 0.45).stage = z > 0 && x > 0 ? 2 : 0;
};

export const fuel_truck: Builder = (k) => {
  k.box('metal', P.metal[1], [2.2, 0.5, 5.2], [0, 0.75, 0]);
  k.box('metal', P.metal[0], [2.1, 1.6, 1.5], [0, 1.6, 1.8]);
  k.box('plain', P.glass[2], [1.9, 0.6, 0.1], [0, 1.9, 2.56], { noCollide: true });
  k.cyl('metal', P.metal[2], [2, 3.5, 2], [0, 2, -0.8], { r: [HALF_PI, 0, 0] });
  k.box('plain', P.accents[0], [2.05, 0.35, 3.3], [0, 2, -0.8], { noCollide: true });
  for (const z of [-1.8, 0, 1.8]) for (const x of [-1, 1]) k.wheel(x, 0.5, z, 1, 0.45);
};

export const moon_buggy: Builder = (k) => {
  k.box('plain', P.white, [1.8, 0.4, 2.8], [0, 0.8, 0]);
  k.sphere('glass', k.glass(), [1.6, 1.4, 1.8], [0, 1.4, 0]);
  k.cyl('plain', P.metal[1], [0.08, 1.4, 0.08], [0.6, 2, -1.1], { noCollide: true });
  k.sphere('glow', P.accents[0], [0.3, 0.3, 0.3], [0.6, 2.75, -1.1], { noCollide: true });
  for (const z of [-1.1, 0, 1.1]) for (const x of [-1, 1]) k.wheel(x, 0.45, z, 0.85, 0.35, P.dark);
};

export const wood_engine: Builder = (k, o) => {
  const paint = paintOf(o);
  k.box('wood', P.wood[1], [2, 0.5, 4.4], [0, 0.6, 0]);
  k.cyl('wood', P.wood[0], [1.6, 2.6, 1.6], [0, 1.65, 0.7], { r: [HALF_PI, 0, 0] });
  k.cyl('plain', paint[0]!, [1.7, 0.3, 1.7], [0, 1.65, 1.6], { r: [HALF_PI, 0, 0], paint: true, noCollide: true });
  k.cyl('plain', paint[0]!, [1.7, 0.3, 1.7], [0, 1.65, 0.1], { r: [HALF_PI, 0, 0], paint: true, noCollide: true });
  k.box('wood', P.wood[2], [2, 2.2, 1.5], [0, 1.95, -1.4]);
  k.box('plain', paint[0]!, [2.3, 0.3, 1.9], [0, 3.2, -1.4], { paint: true });
  k.cyl('wood', P.wood[1], [0.6, 1.2, 0.6], [0, 2.9, 1.5]);
  k.cyl('plain', paint[0]!, [0.85, 0.3, 0.85], [0, 3.6, 1.5], { paint: true });
  k.wedge('plain', P.accents[1], [1.8, 0.8, 0.8], [0, 0.6, 2.5], { r: [-HALF_PI, 0, 0] });
  for (const z of [-1.4, 0, 1.4]) for (const x of [-1.05, 1.05]) k.wheel(x, 0.5, z, 1, 0.3, P.accents[0]);
};

export const wood_traincar: Builder = (k, o) => {
  const paint = paintOf(o);
  k.box('wood', P.wood[1], [2, 0.5, 4.2], [0, 0.6, 0]);
  k.box('wood', k.wood(), [2, 1.3, 4], [0, 1.5, 0]);
  k.box('plain', paint[0]!, [2.05, 0.3, 4.05], [0, 2.05, 0], { paint: true, noCollide: true });
  // cargo blocks
  k.box('wood', P.accents[1], [0.8, 0.8, 0.8], [-0.4, 2.4, -1], { noCollide: true });
  k.box('wood', P.accents[2], [0.8, 0.8, 0.8], [0.4, 2.4, 0.3], { noCollide: true });
  k.box('wood', P.accents[3], [0.8, 0.8, 0.8], [-0.3, 2.4, 1.3], { noCollide: true });
  for (const z of [-1.3, 1.3]) for (const x of [-1.05, 1.05]) k.wheel(x, 0.5, z, 1, 0.3, P.accents[0]);
};

export const park_tram: Builder = (k, o) => {
  const paint = paintOf(o);
  k.box('wood', P.wood[0], [2, 0.6, 4.2], [0, 0.65, 0]);
  for (const z of [-1.8, 1.8]) for (const x of [-0.9, 0.9]) k.cyl('wood', P.wood[1], [0.2, 2, 0.2], [x, 1.95, z]);
  k.box('plain', paint[0]!, [2.3, 0.3, 4.5], [0, 3.05, 0], { paint: true });
  k.box('wood', P.wood[2], [1.8, 0.5, 0.6], [0, 1.2, -0.8]);
  k.box('wood', P.wood[2], [1.8, 0.5, 0.6], [0, 1.2, 0.8]);
  for (const z of [-1.3, 1.3]) for (const x of [-1.05, 1.05]) k.wheel(x, 0.5, z, 0.9, 0.3, P.accents[2]);
};

export const maglev_car: Builder = (k, o) => {
  const paint = paintOf(o);
  k.box('metal', P.metal[2], [2.2, 1.9, 4.4], [0, 1.45, 0]);
  k.box('plain', P.glass[2], [2.25, 0.6, 3.6], [0, 1.8, 0], { noCollide: true });
  k.box('plain', paint[0]!, [2.25, 0.25, 4.45], [0, 0.9, 0], { paint: true, noCollide: true });
  k.box('glow', P.teal, [1.6, 0.2, 4], [0, 0.35, 0], { noCollide: true });
  k.box('metal', P.metal[1], [1.4, 0.4, 4.2], [0, 0.55, 0]);
};

export const digger: Builder = (k) => {
  for (const x of [-1, 1]) k.box('plain', P.dark, [0.7, 0.8, 4], [x, 0.4, 0]);
  k.box('metal', P.metal[0], [2.4, 1.2, 2.6], [0, 1.4, -0.3], { tag: 'turret' });
  k.box('metal', P.metal[2], [1.2, 1.4, 1.2], [-0.5, 2.7, 0], { tag: 'turret' });
  k.box('plain', P.glass[2], [1.25, 0.6, 0.1], [-0.5, 2.9, 0.62], { noCollide: true, tag: 'turret' });
  k.box('plain', P.accents[1], [0.5, 0.5, 3], [0.6, 2.6, 1.6], { r: [-0.5, 0, 0], tag: 'arm' });
  k.box('plain', P.accents[1], [0.45, 2.2, 0.45], [0.6, 2.4, 3.2], { r: [0.3, 0, 0], tag: 'arm' });
  k.box('metal', P.metal[1], [1.1, 0.8, 0.8], [0.6, 1.2, 3.6], { tag: 'bucket' });
};

export const dump_truck: Builder = (k) => {
  // stages: 1 the windscreen, 2 the cab and a wheel (the tipping bed is an animation pivot and stays)
  k.box('metal', P.metal[1], [2.4, 0.6, 4.6], [0, 0.9, 0], { stage: 0 });
  k.box('metal', P.metal[0], [2.2, 1.6, 1.3], [0, 1.95, 1.65], { stage: 2 });
  k.box('plain', P.glass[2], [1.9, 0.6, 0.1], [0, 2.3, 2.32], { noCollide: true, stage: 1 });
  k.box('plain', P.accents[1], [2.4, 1.5, 2.9], [0, 1.95, -0.8], { tag: 'bed' });
  k.box('wood', P.dirt, [2, 0.6, 2.4], [0, 2.6, -0.8], { tag: 'bed', noCollide: true });
  for (const z of [-1.5, 1.5]) for (const x of [-1.2, 1.2]) k.wheel(x, 0.6, z, 1.2, 0.55).stage = z > 0 && x > 0 ? 2 : 0;
};

export const bulldozer: Builder = (k) => {
  for (const x of [-1.05, 1.05]) k.box('plain', P.dark, [0.7, 0.9, 3.6], [x, 0.45, 0]);
  k.box('metal', P.metal[0], [2.2, 1.3, 2.8], [0, 1.5, -0.3]);
  k.box('metal', P.metal[2], [1.4, 1.2, 1.2], [0, 2.75, -0.8]);
  k.box('plain', P.accents[1], [3, 1.4, 0.4], [0, 0.9, 2.2]);
  k.cyl('plain', P.dark, [0.25, 1, 0.25], [0.6, 2.6, 0.4], { noCollide: true });
};

export const mixer_truck: Builder = (k) => {
  k.box('metal', P.metal[1], [2.3, 0.6, 4.8], [0, 0.9, 0]);
  k.box('metal', P.metal[0], [2.2, 1.6, 1.3], [0, 1.95, 1.75]);
  k.box('plain', P.glass[2], [1.9, 0.6, 0.1], [0, 2.3, 2.42], { noCollide: true });
  k.cyl('metal', P.metal[2], [2, 2.8, 2], [0, 2.3, -0.7], { r: [HALF_PI - 0.25, 0, 0], tag: 'drum' });
  k.cyl('plain', P.accents[0], [2.05, 0.35, 2.05], [0, 2.3, -0.2], { r: [HALF_PI - 0.25, 0, 0], tag: 'drum', noCollide: true });
  k.cyl('plain', P.accents[1], [2.05, 0.35, 2.05], [0, 2.3, -1.2], { r: [HALF_PI - 0.25, 0, 0], tag: 'drum', noCollide: true });
  for (const z of [-1.6, 0, 1.6]) for (const x of [-1.15, 1.15]) k.wheel(x, 0.55, z, 1.1, 0.45);
};

/** Mixer-style helper used by catastrophe and rescue builders. */
export function wheelsUnder(k: Kit, zs: number[], half: number, d = 1): void {
  for (const z of zs) for (const x of [-half, half]) k.wheel(x, d / 2, z, d, 0.45);
}
