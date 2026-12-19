// Big things: towers, cranes, bridges, rockets and the Mega Tower.
import { PALETTE as P } from '../../render/palette';
import type { Builder, BuildOpts, Kit } from './kit';

const HALF_PI = Math.PI / 2;

/** Rails and sleepers along local Z (used by rail bridges so the track breaks with the bridge). */
function railsAlongZ(k: Kit, len: number, y: number): void {
  const n = Math.floor(len / 1);
  for (let i = 0; i < n; i++) k.box('wood', P.sleeper, [2.4, 0.15, 0.4], [0, y + 0.075, -len / 2 + 0.5 + i], { noCollide: true });
  for (const x of [-0.75, 0.75]) k.box('metal', P.rail, [0.14, 0.16, len], [x, y + 0.23, 0], { noCollide: true });
}

export const wood_bridge: Builder = (k) => {
  const len = 10;
  k.box('wood', P.wood[1], [3.6, 0.35, len], [0, 0.05, 0]);
  for (const z of [-3, 0, 3]) {
    for (const x of [-1.6, 1.6]) k.box('wood', P.wood[0], [0.4, 1.4, 0.4], [x, -0.5, z], { noCollide: true });
  }
  for (const x of [-1.75, 1.75]) {
    k.box('wood', P.wood[2], [0.2, 0.2, len], [x, 1, 0], { noCollide: true });
    for (const z of [-4.5, -1.5, 1.5, 4.5]) k.box('wood', P.wood[0], [0.2, 0.9, 0.2], [x, 0.55, z], { noCollide: true });
  }
  railsAlongZ(k, len, 0.22);
  k.collider([3.6, 1.2, len], [0, 0.5, 0]);
};

export const steel_bridge: Builder = (k) => {
  const len = 14;
  k.box('metal', P.metal[1], [4.2, 0.5, len], [0, 0.6, 0]);
  k.box('plain', P.road, [3.4, 0.08, len], [0, 0.88, 0], { noCollide: true });
  for (const x of [-2, 2]) {
    k.box('metal', P.metal[0], [0.35, 0.35, len], [x, 4, 0]);
    for (let i = 0; i <= 4; i++) {
      const z = -len / 2 + (len / 4) * i;
      k.box('metal', P.metal[2], [0.3, 3.2, 0.3], [x, 2.4, z]);
      if (i < 4) k.box('metal', P.metal[0], [0.25, 4.4, 0.25], [x, 2.4, z + len / 8], { r: [i % 2 ? 0.75 : -0.75, 0, 0] });
    }
  }
  for (let i = 0; i <= 4; i++) k.box('metal', P.metal[1], [4.2, 0.25, 0.25], [0, 4, -len / 2 + (len / 4) * i], { noCollide: true });
  k.collider([4.4, 4.2, len], [0, 2.2, 0]);
};

export const clock_tower: Builder = (k) => {
  k.box('wood', P.wood[0], [4.6, 7, 4.6], [0, 3.5, 0]);
  k.box('wood', P.wood[1], [5, 0.5, 5], [0, 7.2, 0]);
  k.box('wood', P.wood[2], [3.8, 4, 3.8], [0, 9.4, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const x = Math.sin(a) * 1.95;
    const z = Math.cos(a) * 1.95;
    k.cyl('plain', P.white, [2.6, 0.2, 2.6], [x, 9.6, z], { r: [HALF_PI, a, 0], noCollide: true });
    k.box('plain', P.dark, [0.15, 1, 0.1], [x * 1.04, 9.9, z * 1.04], { r: [0, a, 0], noCollide: true });
    k.box('plain', P.dark, [0.7, 0.15, 0.1], [x * 1.04 + Math.cos(a) * 0.3, 9.6, z * 1.04 - Math.sin(a) * 0.3], { r: [0, a, 0], noCollide: true });
  }
  k.cone('plain', P.accents[0], [5, 4.4, 5], [0, 13.6, 0]);
  k.sphere('plain', P.accents[1], [0.6, 0.6, 0.6], [0, 16, 0]);
  k.box('plain', P.accents[3], [1.4, 2.4, 0.2], [0, 1.2, 2.35], { noCollide: true });
};

export const observation_tower: Builder = (k) => {
  k.cyl('glass', P.glass[2], [2.2, 15, 2.2], [0, 7.5, 0]);
  k.cyl('plain', P.white, [3.4, 0.8, 3.4], [0, 0.4, 0]);
  k.cyl('glass', P.glass[0], [5, 2.6, 5], [0, 15.6, 0]);
  k.cyl('plain', P.white, [5.4, 0.35, 5.4], [0, 14.2, 0]);
  k.cone('plain', P.accents[3], [5.6, 2, 5.6], [0, 17.9, 0]);
  k.cyl('plain', P.accents[1], [0.15, 2, 0.15], [0, 19.6, 0], { noCollide: true });
};

export const control_tower: Builder = (k) => {
  k.box('glass', P.glass[2], [3.6, 13, 3.6], [0, 6.5, 0]);
  k.box('plain', P.white, [4.6, 1, 4.6], [0, 0.5, 0]);
  k.cyl('glass', P.glass[0], [6, 3, 6], [0, 14.5, 0]);
  k.cyl('plain', P.dark, [6.4, 0.6, 6.4], [0, 16.3, 0]);
  k.cyl('plain', P.metal[1], [0.2, 3, 0.2], [0, 18, 0], { noCollide: true });
  k.sphere('glow', P.accents[0], [0.5, 0.5, 0.5], [0, 19.6, 0], { noCollide: true });
};

export const glass_spire: Builder = (k) => {
  let y = 0;
  let w = 6;
  for (let i = 0; i < 5; i++) {
    const h = 4.2;
    k.box('glass', i % 2 ? P.glass[1] : P.glass[0], [w, h, w], [0, y + h / 2, 0]);
    k.box('plain', P.white, [w + 0.2, 0.3, w + 0.2], [0, y + h, 0], { noCollide: true });
    y += h;
    w *= 0.82;
  }
  k.cone('glass', P.glass[2], [w + 0.4, 5, w + 0.4], [0, y + 2.5, 0]);
  k.sphere('glow', P.accents[4], [0.6, 0.6, 0.6], [0, y + 5.2, 0], { noCollide: true });
};

export const water_tower: Builder = (k) => {
  for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) {
    k.cyl('metal', P.metal[1], [0.4, 7, 0.4], [x, 3.5, z]);
  }
  k.box('metal', P.metal[0], [3.6, 0.25, 0.25], [0, 3.5, 1.6], { noCollide: true });
  k.box('metal', P.metal[0], [3.6, 0.25, 0.25], [0, 3.5, -1.6], { noCollide: true });
  k.cyl('metal', P.metal[2], [4.6, 3.6, 4.6], [0, 8.8, 0]);
  k.cone('metal', P.metal[0], [5, 1.8, 5], [0, 11.5, 0]);
  k.box('plain', P.accents[0], [4.7, 0.5, 4.7], [0, 8.8, 0], { noCollide: true, r: [0, 0.785, 0] });
};

export const mobile_crane: Builder = (k) => {
  k.box('metal', P.metal[1], [2.8, 1, 7.4], [0, 1.1, 0]);
  k.box('metal', P.metal[0], [2.6, 1.6, 1.6], [0, 2.4, 2.9]);
  k.box('plain', P.glass[2], [2.3, 0.6, 0.1], [0, 2.7, 3.72], { noCollide: true });
  k.box('metal', P.metal[2], [2.2, 1.2, 2.4], [0, 2.2, -1.6]);
  k.box('plain', P.accents[1], [0.7, 0.7, 10], [0, 6, -0.4], { r: [-0.75, 0, 0] });
  k.cyl('plain', P.dark, [0.06, 4, 0.06], [0, 7.6, 3.4], { noCollide: true });
  k.box('plain', P.accents[0], [0.6, 0.6, 0.6], [0, 5.4, 3.4], { noCollide: true });
  for (const z of [-2.6, -1, 1, 2.6]) for (const x of [-1.4, 1.4]) k.wheel(x, 0.55, z, 1.1, 0.45);
  k.collider([2.8, 3.2, 7.4], [0, 1.6, 0]);
  k.collider([1, 8, 2], [0, 6.5, -0.4], [-0.75, 0, 0]);
};

export const skyscraper_frame: Builder = (k) => {
  const floors = 5;
  const w = 6.4;
  const fh = 3.4;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    k.box('metal', P.metal[1], [0.5, floors * fh, 0.5], [(x * w) / 2, (floors * fh) / 2, (z * w) / 2]);
  }
  for (let f = 1; f <= floors; f++) {
    const y = f * fh;
    k.box('metal', P.metal[0], [w, 0.4, 0.4], [0, y, w / 2]);
    k.box('metal', P.metal[0], [w, 0.4, 0.4], [0, y, -w / 2]);
    k.box('metal', P.metal[2], [0.4, 0.4, w], [w / 2, y, 0]);
    k.box('metal', P.metal[2], [0.4, 0.4, w], [-w / 2, y, 0]);
    if (f <= 2) k.box('plain', P.white, [w - 0.4, 0.2, w - 0.4], [0, y - 0.1, 0], { noCollide: true });
  }
  k.box('plain', P.accents[1], [0.3, fh * 1.2, 0.3], [w / 2, fh * 1.6, w / 2 - 0.1], { r: [0.8, 0, 0], noCollide: true });
  k.box('glass', P.glass[1], [w - 0.4, fh - 0.4, 0.1], [0, fh / 2, w / 2], { noCollide: true });
};

export const radar_dish: Builder = (k) => {
  k.box('metal', P.metal[1], [3.6, 3, 3.6], [0, 1.5, 0]);
  k.cyl('metal', P.metal[0], [0.8, 2.6, 0.8], [0, 4.3, 0]);
  k.cone('metal', P.metal[2], [5.4, 1.4, 5.4], [0, 6.6, 0], { r: [Math.PI - 0.5, 0, 0], tag: 'spin' });
  k.cyl('plain', P.dark, [0.1, 2, 0.1], [0, 7, 0.8], { r: [0.5, 0, 0], noCollide: true, tag: 'spin' });
  k.sphere('glow', P.accents[0], [0.4, 0.4, 0.4], [0, 7.9, 1.3], { noCollide: true, tag: 'spin' });
  k.collider([3.6, 5.6, 3.6], [0, 2.8, 0]);
  k.collider([5, 2.6, 5], [0, 6.6, 0]);
};

export const fuel_tank: Builder = (k) => {
  k.cyl('metal', P.metal[2], [5, 5.4, 5], [0, 2.9, 0]);
  k.sphere('metal', P.metal[0], [5, 2.4, 5], [0, 5.6, 0]);
  k.cyl('plain', P.accents[k.rng.int(0, 4)]!, [5.08, 0.7, 5.08], [0, 2.2, 0], { noCollide: true });
  k.cyl('plain', P.white, [5.4, 0.3, 5.4], [0, 0.15, 0]);
  k.box('plain', P.accents[1], [0.15, 5.6, 0.5], [2.55, 2.9, 0], { noCollide: true });
};

export const power_pylon: Builder = (k, o: BuildOpts) => {
  const h = 11;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    k.box('metal', P.metal[1], [0.25, h, 0.25], [x * 0.75, h / 2, z * 0.75], { r: [z * -0.06, 0, x * 0.06] });
  }
  for (const y of [3, 6, 9]) {
    k.box('metal', P.metal[0], [1.7, 0.2, 0.2], [0, y, 0.6], { noCollide: true });
    k.box('metal', P.metal[0], [1.7, 0.2, 0.2], [0, y, -0.6], { noCollide: true });
  }
  k.box('metal', P.metal[2], [5, 0.35, 0.35], [0, h - 0.8, 0]);
  k.box('metal', P.metal[2], [3.6, 0.3, 0.3], [0, h - 2.6, 0]);
  k.cone('metal', P.metal[1], [0.8, 1.4, 0.8], [0, h + 0.6, 0]);
  k.collider([2, h, 2], [0, h / 2, 0]);
  k.collider([5, 0.5, 0.5], [0, h - 0.8, 0]);
  if (o.wireTo) {
    const [dx, dz] = o.wireTo;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    for (const x of [-2.3, 2.3]) {
      k.box('plain', P.dark, [0.08, 0.08, len], [dx / 2 + x * Math.cos(yaw), h - 1.5, dz / 2 - x * Math.sin(yaw)], { r: [0, yaw, 0], noCollide: true, tag: 'wire' });
    }
  }
};

export const tower_crane: Builder = (k) => {
  const h = 22;
  k.box('plain', P.white, [3.6, 1, 3.6], [0, 0.5, 0]);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    k.box('metal', P.metal[1], [0.3, h, 0.3], [x * 0.8, h / 2 + 1, z * 0.8]);
  }
  for (let y = 3; y < h; y += 3) {
    k.box('plain', P.accents[1], [1.9, 0.18, 0.18], [0, y, 0.8], { r: [0, 0, 0.6], noCollide: true });
    k.box('plain', P.accents[1], [1.9, 0.18, 0.18], [0, y, -0.8], { r: [0, 0, -0.6], noCollide: true });
  }
  k.box('metal', P.metal[2], [2.2, 2, 2.2], [0, h + 2, 0]);
  k.box('plain', P.glass[2], [2.25, 0.8, 1], [0, h + 2.2, 0.7], { noCollide: true });
  // jib (+Z) and counter-jib (−Z)
  k.box('plain', P.accents[1], [1.2, 1, 18], [0, h + 3.5, 8.5]);
  k.box('plain', P.accents[1], [1.2, 1, 7], [0, h + 3.5, -4]);
  k.box('metal', P.metal[1], [2, 2, 2], [0, h + 2.5, -6.5]);
  k.cone('metal', P.metal[0], [0.9, 3, 0.9], [0, h + 5.5, 0]);
  k.cyl('plain', P.dark, [0.08, 8, 0.08], [0, h - 1, 14], { noCollide: true });
  k.box('plain', P.accents[0], [0.8, 0.6, 0.8], [0, h - 5.2, 14], { noCollide: true });
  k.collider([2, h + 3, 2], [0, (h + 3) / 2, 0]);
  k.collider([1.2, 1, 25], [0, h + 3.5, 5]);
};

export const robot_statue: Builder = (k) => {
  const body = P.metal[k.rng.int(0, 2)]!;
  for (const x of [-1.4, 1.4]) {
    k.box('metal', P.metal[1], [1.8, 7, 2.2], [x, 3.5, 0]);
    k.box('plain', P.dark, [2, 1, 2.8], [x, 0.5, 0.3]);
  }
  k.box('metal', body, [6, 7, 4], [0, 10.5, 0]);
  k.box('glass', P.glass[2], [4, 2.6, 0.2], [0, 11, 2.05]);
  for (const x of [-3.8, 3.8]) {
    k.box('metal', P.metal[2], [1.4, 6, 1.6], [x, 10, 0]);
    k.box('plain', P.accents[1], [1.6, 1.2, 1.8], [x, 6.6, 0]);
  }
  k.box('metal', P.metal[2], [3.2, 2.6, 3], [0, 15.3, 0]);
  k.box('glow', P.teal, [2.6, 0.5, 0.2], [0, 15.5, 1.55], { noCollide: true });
  k.cyl('plain', P.accents[0], [0.2, 1.6, 0.2], [0, 17.4, 0], { noCollide: true });
  k.sphere('glow', P.accents[0], [0.6, 0.6, 0.6], [0, 18.3, 0], { noCollide: true });
};

export const launch_rocket: Builder = (k) => {
  k.box('plain', P.metal[1], [7, 0.8, 7], [0, 0.4, 0]);
  const stripes = [P.accents[0], P.white, P.accents[0], P.white, P.accents[0]];
  for (let i = 0; i < 5; i++) {
    k.cyl('metal', i % 2 ? P.metal[2] : P.white, [2.8, 3.2, 2.8], [0, 2.4 + i * 3.2, 0], { tag: 'rocket' });
    k.cyl('plain', stripes[i]!, [2.86, 0.5, 2.86], [0, 3.8 + i * 3.2, 0], { noCollide: true, tag: 'rocket' });
  }
  k.cone('plain', P.accents[0], [2.8, 4, 2.8], [0, 18.8, 0], { tag: 'rocket' });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.wedge('plain', P.accents[1], [0.3, 3, 2.4], [Math.sin(a) * 1.8, 2.6, Math.cos(a) * 1.8], { r: [0, a + HALF_PI, 0], tag: 'rocket' });
  }
  for (const x of [-2.2, 2.2]) {
    k.cyl('metal', P.metal[0], [1.2, 6, 1.2], [x, 3.8, 0], { tag: 'rocket' });
    k.cone('plain', P.accents[1], [1.2, 1.4, 1.2], [x, 7.5, 0], { tag: 'rocket' });
  }
  // gantry tower
  k.box('metal', P.metal[1], [1.4, 18, 1.4], [0, 9.8, -3]);
  for (let y = 3; y < 18; y += 3.5) k.box('plain', P.accents[1], [0.3, 0.3, 1.6], [0, y, -2], { noCollide: true });
  k.collider([4, 20, 4], [0, 10, 0]);
};

export const mega_tower: Builder = (k) => {
  k.box('metal', P.metal[1], [12, 1.6, 12], [0, 0.8, 0]);
  let y = 1.6;
  let w = 10.5;
  const tiers = [8, 8, 7, 7, 6, 6];
  tiers.forEach((h, i) => {
    k.box('glass', i % 2 ? P.glass[0] : P.glass[2], [w, h, w], [0, y + h / 2, 0]);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      k.box('metal', P.metal[2], [0.8, h, 0.8], [(x * w) / 2, y + h / 2, (z * w) / 2]);
    }
    k.box('metal', P.metal[0], [w + 0.6, 0.6, w + 0.6], [0, y + h, 0]);
    k.box('plain', P.accents[(i + 2) % 5]!, [w + 0.7, 0.25, w + 0.7], [0, y + h - 0.6, 0], { noCollide: true });
    y += h;
    w *= 0.86;
  });
  k.box('glow', P.teal, [w * 0.8, 1, w * 0.8], [0, y + 0.5, 0], { noCollide: true });
  k.cone('metal', P.metal[2], [w, 8, w], [0, y + 4, 0]);
  k.cyl('plain', P.accents[0], [0.3, 5, 0.3], [0, y + 10, 0], { noCollide: true });
  k.sphere('glow', P.accents[0], [1, 1, 1], [0, y + 12.6, 0], { noCollide: true });
};
