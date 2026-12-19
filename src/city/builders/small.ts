// Small things: street furniture, fences, trees, poles.
import { PALETTE as P } from '../../render/palette';
import type { Builder, BuildOpts, Kit } from './kit';

const HALF_PI = Math.PI / 2;

export const fence: Builder = (k) => {
  const c = k.wood();
  for (const x of [-1.5, 1.5]) k.box('wood', P.wood[1], [0.25, 1.3, 0.25], [x, 0.65, 0]);
  k.box('wood', c, [3.2, 0.2, 0.12], [0, 0.45, 0]);
  k.box('wood', c, [3.2, 0.2, 0.12], [0, 0.95, 0]);
  for (let i = 0; i < 5; i++) k.box('wood', P.wood[2], [0.3, 1.2, 0.1], [-1.1 + i * 0.55, 0.65, 0.08], { noCollide: true });
};

export const sawhorse: Builder = (k) => {
  k.box('plain', P.accents[0], [1.6, 0.25, 0.25], [0, 1, 0]);
  k.box('plain', P.white, [0.5, 0.26, 0.26], [0, 1, 0], { noCollide: true });
  for (const x of [-0.6, 0.6]) {
    k.box('wood', P.wood[0], [0.15, 1.1, 0.15], [x, 0.5, 0.25], { r: [0.4, 0, 0] });
    k.box('wood', P.wood[0], [0.15, 1.1, 0.15], [x, 0.5, -0.25], { r: [-0.4, 0, 0] });
  }
};

export const bench: Builder = (k) => {
  k.box('wood', k.wood(), [1.9, 0.15, 0.6], [0, 0.55, 0]);
  k.box('wood', k.wood(), [1.9, 0.5, 0.12], [0, 0.95, -0.3]);
  for (const x of [-0.8, 0.8]) k.box('plain', P.dark, [0.12, 0.5, 0.5], [x, 0.25, 0]);
};

export const mailbox: Builder = (k) => {
  k.box('wood', P.wood[1], [0.18, 1, 0.18], [0, 0.5, 0]);
  k.box('wood', P.wood[0], [0.45, 0.4, 0.6], [0, 1.15, 0]);
  k.box('plain', P.accents[0], [0.06, 0.35, 0.12], [0.25, 1.35, 0.15], { noCollide: true });
};

export const power_pole: Builder = (k, o: BuildOpts) => {
  k.cyl('wood', P.wood[1], [0.35, 7, 0.35], [0, 3.5, 0]);
  k.box('wood', P.wood[0], [2, 0.2, 0.2], [0, 6.6, 0]);
  for (const x of [-0.8, 0.8]) k.cyl('plain', P.white, [0.18, 0.3, 0.18], [x, 6.85, 0], { noCollide: true });
  k.collider([0.4, 7, 0.4], [0, 3.5, 0]);
  wiresTo(k, o, 6.9, [-0.8, 0.8]);
};

/** Sagging wires from this pole to the next one (decor, no collider). */
function wiresTo(k: Kit, o: BuildOpts, y: number, xs: number[]): void {
  if (!o.wireTo) return;
  const [dx, dz] = o.wireTo;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  for (const x of xs) {
    const ox = x * Math.cos(yaw);
    const oz = -x * Math.sin(yaw);
    k.box('plain', P.dark, [0.06, 0.06, len], [dx / 2 + ox, y - 0.4, dz / 2 + oz], { r: [0, yaw, 0], noCollide: true, tag: 'wire' });
  }
}

export const crossing_barrier: Builder = (k) => {
  k.cyl('wood', P.wood[1], [0.3, 1.6, 0.3], [0, 0.8, 0]);
  k.box('wood', P.wood[0], [0.5, 0.5, 0.5], [0, 1.4, 0]);
  k.sphere('plain', P.accents[1], [0.4, 0.4, 0.4], [0, 1.85, 0], { noCollide: true, tag: 'bell' });
  k.box('glow', P.accents[0], [0.2, 0.2, 0.1], [0, 1.4, 0.3], { noCollide: true, tag: 'lamp' });
  // the arm: pivots at the post top, points along +X when up-rotated by the crossing system
  const arm = k.box('plain', P.white, [4.2, 0.22, 0.18], [2.2, 1.4, 0], { tag: 'arm', noCollide: true });
  void arm;
  for (let i = 0; i < 3; i++) {
    k.box('plain', P.accents[0], [0.5, 0.24, 0.2], [1.1 + i * 1.2, 1.4, 0], { tag: 'arm', noCollide: true });
  }
  k.collider([0.6, 1.9, 0.6], [0, 0.95, 0]);
};

export const tree: Builder = (k) => {
  const h = k.rng.range(1.6, 2.4);
  k.cyl('wood', P.wood[1], [0.55, h, 0.55], [0, h / 2, 0]);
  const leaf = k.rng.pick(P.leaf);
  const style = k.rng.int(0, 2);
  if (style === 0) {
    k.sphere('wood', leaf, [2.4, 2.2, 2.4], [0, h + 0.9, 0]);
    k.sphere('wood', P.leaf[1], [1.5, 1.4, 1.5], [0.3, h + 2, 0.2]);
  } else if (style === 1) {
    k.box('wood', leaf, [2.2, 1.4, 2.2], [0, h + 0.6, 0]);
    k.box('wood', P.leaf[1], [1.6, 1.2, 1.6], [0, h + 1.8, 0], { r: [0, 0.6, 0] });
    k.box('wood', P.leaf[2], [0.9, 0.8, 0.9], [0, h + 2.7, 0]);
  } else {
    k.cone('wood', leaf, [2.6, 2.4, 2.6], [0, h + 1, 0]);
    k.cone('wood', P.leaf[1], [2, 2, 2], [0, h + 2.4, 0]);
  }
};

export const fern: Builder = (k) => {
  const h = k.rng.range(2.4, 3.4);
  k.cyl('wood', P.wood[1], [0.5, h, 0.5], [0, h / 2, 0]);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k.rng.range(-0.2, 0.2);
    const leaf = k.rng.pick(P.leaf);
    k.box('wood', leaf, [0.7, 0.15, 2.4], [Math.sin(a) * 1.1, h + 0.1, Math.cos(a) * 1.1], { r: [-0.35, a, 0] });
  }
  k.sphere('wood', P.leaf[2], [0.8, 0.8, 0.8], [0, h + 0.3, 0]);
};

export const traffic_light: Builder = (k) => {
  k.cyl('plain', P.metal[1], [0.18, 3.2, 0.18], [0, 1.6, 0]);
  k.box('glass', P.glass[2], [0.55, 1.5, 0.45], [0, 3.5, 0]);
  const lights = [P.accents[0], P.accents[1], P.accents[2]];
  lights.forEach((c, i) => k.sphere('glow', c, [0.32, 0.32, 0.2], [0, 3.95 - i * 0.45, 0.24], { noCollide: true, tag: `light${i}` }));
};

export const street_lamp: Builder = (k) => {
  k.cyl('plain', P.metal[1], [0.16, 3.4, 0.16], [0, 1.7, 0]);
  k.sphere('glass', P.glass[1], [0.8, 0.8, 0.8], [0, 3.7, 0]);
  k.sphere('glow', P.accents[1], [0.35, 0.35, 0.35], [0, 3.7, 0], { noCollide: true });
  k.cone('plain', P.dark, [0.7, 0.3, 0.7], [0, 4.2, 0], { noCollide: true });
};

export const bus_shelter: Builder = (k) => {
  k.box('glass', k.glass(), [2.8, 0.15, 1.4], [0, 2.3, 0]);
  k.box('glass', P.glass[1], [2.8, 2.1, 0.1], [0, 1.15, -0.6]);
  for (const x of [-1.35, 1.35]) k.box('glass', P.glass[0], [0.1, 2.1, 1.1], [x, 1.15, -0.05]);
  k.box('wood', P.wood[0], [2, 0.15, 0.4], [0, 0.6, -0.35], { noCollide: true });
  k.box('plain', P.accents[1], [0.8, 0.5, 0.05], [0.9, 1.9, -0.54], { noCollide: true });
};

export const phone_booth: Builder = (k) => {
  k.box('glass', k.glass(), [1.2, 2.4, 1.2], [0, 1.3, 0]);
  k.box('plain', k.accent(), [1.35, 0.3, 1.35], [0, 2.65, 0]);
  k.box('plain', P.white, [1.3, 0.15, 1.3], [0, 0.08, 0]);
  k.box('plain', P.dark, [0.3, 0.4, 0.15], [0, 1.4, -0.45], { noCollide: true });
};

export const girder_stack: Builder = (k) => {
  const n = k.rng.int(3, 5);
  for (let i = 0; i < n; i++) {
    const y = 0.25 + i * 0.42;
    const off = (i % 2) * 0.4 - 0.2;
    k.box('metal', i % 2 ? P.metal[0] : P.metal[1], [3.6, 0.4, 0.5], [off, y, -0.5]);
    k.box('metal', i % 2 ? P.metal[1] : P.metal[2], [3.6, 0.4, 0.5], [-off, y, 0.4]);
  }
  k.box('plain', P.accents[1], [0.1, 0.4, 1.4], [1.85, 0.3, 0], { noCollide: true });
};

export const satellite_dish: Builder = (k) => {
  k.box('metal', P.metal[1], [2.2, 1, 2.2], [0, 0.5, 0]);
  k.cyl('metal', P.metal[0], [0.4, 1.8, 0.4], [0, 1.9, 0]);
  k.cone('metal', P.metal[2], [3.4, 0.9, 3.4], [0, 3.2, 0], { r: [Math.PI - 0.6, 0, 0], tag: 'dish' });
  k.cyl('plain', P.dark, [0.08, 1.4, 0.08], [0, 3.4, 0.35], { r: [0.6, 0, 0], noCollide: true });
  k.sphere('glow', P.accents[0], [0.3, 0.3, 0.3], [0, 4, 0.8], { noCollide: true });
};

void HALF_PI;
