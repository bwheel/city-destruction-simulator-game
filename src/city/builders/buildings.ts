// Buildings: houses, shops, glass buildings and the good-guy stations. Front faces +Z.
import { PALETTE as P } from '../../render/palette';
import type { Builder, Kit } from './kit';

const HALF_PI = Math.PI / 2;

function windows(k: Kit, w: number, y: number, z: number, n: number, color: string = P.glass[1], stage?: number): void {
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    k.box('glass', color, [0.9, 0.9, 0.12], [x, y, z], { noCollide: true, ...(stage !== undefined ? { stage } : {}) });
  }
}

export const cottage: Builder = (k) => {
  const wall = k.wood();
  const roof = k.accent();
  const w = k.rng.range(4.2, 4.8);
  const h = k.rng.range(2.6, 3.2);
  // stages (§5.3): 1 chimney and shutters, 2 the roof, then the walls on the break
  k.box('wood', wall, [w, h, w], [0, h / 2, 0], { stage: 0 });
  k.wedge('plain', roof, [w + 0.7, 2.2, w + 0.5], [0, h + 1.1, 0], { stage: 2 });
  k.box('plain', k.accent(), [1.1, 1.8, 0.15], [0, 0.9, w / 2 + 0.05]);
  windows(k, w, h * 0.6, w / 2 + 0.05, 2, P.glass[1], 1);
  k.box('wood', P.wood[1], [0.6, 1.4, 0.6], [w * 0.25, h + 1.6, -w * 0.2], { stage: 1 });
};

export const shop: Builder = (k) => {
  const w = 5.6;
  const d = 4.4;
  const h = 3.4;
  // stages: 1 the sign and awning, 2 the roof trim and shop window
  k.box('wood', k.wood(), [w, h, d], [0, h / 2, 0], { stage: 0 });
  k.box('plain', P.white, [w + 0.3, 0.35, d + 0.3], [0, h + 0.17, 0], { stage: 2 });
  k.wedge('plain', k.accent(), [1.2, 0.9, w + 0.2], [0, h - 0.4, d / 2 + 0.6], { r: [0, HALF_PI, 0], stage: 1 });
  k.box('glass', P.glass[1], [3.6, 1.6, 0.12], [-0.6, 1.4, d / 2 + 0.05], { noCollide: true, stage: 2 });
  k.box('plain', k.accent(), [1, 2, 0.15], [2, 1, d / 2 + 0.05]);
  k.box('wood', k.wood(), [2.4, 0.8, 0.3], [0, h + 0.75, d / 2 - 0.2], { stage: 1 });
};

export const playground: Builder = (k) => {
  const post = k.wood();
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]] as const) {
    k.cyl('wood', post, [0.35, 3, 0.35], [x - 1, 1.5, z]);
  }
  k.box('wood', k.wood(), [3.4, 0.3, 3.4], [-1, 1.6, 0]);
  k.wedge('plain', k.accent(), [3.8, 1.4, 3.8], [-1, 3.7, 0]);
  k.box('plain', k.accent(), [1.2, 0.2, 3.6], [1.8, 0.85, 0], { r: [0, 0, -0.42] });
  // swing frame
  k.box('wood', post, [0.3, 2.6, 0.3], [2.6, 1.3, -2.4]);
  k.box('wood', post, [0.3, 2.6, 0.3], [-0.6, 1.3, -2.4]);
  k.box('wood', post, [3.6, 0.3, 0.3], [1, 2.6, -2.4]);
  k.box('plain', k.accent(), [0.8, 0.15, 0.5], [1, 0.8, -2.4]);
};

export const site_office: Builder = (k) => {
  const w = 5.6;
  const d = 3.2;
  k.box('wood', k.wood(), [w, 2.8, d], [0, 1.6, 0]);
  k.box('plain', P.white, [w + 0.2, 0.25, d + 0.2], [0, 3.1, 0]);
  k.box('plain', P.dark, [w, 0.2, d], [0, 0.1, 0]);
  windows(k, w, 1.9, d / 2 + 0.05, 3);
  k.box('plain', P.accents[1], [1, 1.9, 0.15], [w / 2 - 0.8, 1.15, d / 2 + 0.05]);
  k.box('plain', P.accents[1], [w, 0.25, 0.1], [0, 2.75, d / 2 + 0.06], { noCollide: true });
};

export const barn: Builder = (k) => {
  const w = 8;
  const d = 6.4;
  const h = 4.2;
  const wall = P.wood[1];
  // stages: 1 silo cap and loft window, 2 the roof, 3 the doors and the silo
  k.box('wood', wall, [w, h, d], [0, h / 2, 0], { stage: 0 });
  k.wedge('plain', P.accents[0], [w + 0.6, 2.2, d + 0.6], [0, h + 1.1, 0], { r: [0, HALF_PI, 0], stage: 2 });
  k.box('plain', P.white, [2.8, 3.2, 0.2], [0, 1.6, d / 2 + 0.06]);
  k.box('wood', wall, [1.2, 3, 0.25], [-0.7, 1.5, d / 2 + 0.15], { r: [0, 0, 0.6], stage: 3 });
  k.box('wood', wall, [1.2, 3, 0.25], [0.7, 1.5, d / 2 + 0.15], { r: [0, 0, -0.6], stage: 3 });
  k.box('plain', P.white, [1.2, 1.2, 0.2], [0, h + 0.8, d / 2 + 0.1], { stage: 1 });
  k.cyl('wood', P.wood[0], [2.4, 6, 2.4], [w / 2 + 1.4, 3, -1], { stage: 3 });
  k.sphere('plain', P.accents[0], [2.5, 2.2, 2.5], [w / 2 + 1.4, 6, -1], { stage: 1 });
};

export const train_station: Builder = (k) => {
  const w = 11;
  const d = 4;
  const h = 3.6;
  k.box('wood', P.wood[0], [w, h, d], [0, h / 2, -0.8]);
  k.wedge('plain', P.accents[0], [d + 1, 2, w + 0.6], [0, h + 1, -0.8], { r: [0, HALF_PI, 0] });
  // platform canopy on the track side (+Z)
  k.box('wood', P.wood[2], [w + 1, 0.4, 0.8], [0, 0.2, 1.8]);
  for (const x of [-4.5, -1.5, 1.5, 4.5]) k.cyl('wood', P.wood[1], [0.3, 3, 0.3], [x, 1.7, 2.1]);
  k.box('plain', P.accents[1], [w + 1.2, 0.3, 2.2], [0, 3.3, 1.6], { r: [0.12, 0, 0] });
  windows(k, w, 1.8, 1.25, 5);
  k.box('plain', P.accents[3], [1.4, 2.2, 0.15], [0, 1.1, 1.25]);
  // clock tower lump on the roof
  k.box('wood', P.wood[1], [1.6, 2.4, 1.6], [0, h + 2.6, -0.8]);
  k.cyl('plain', P.white, [1.2, 0.15, 1.2], [0, h + 3, 0.05], { r: [HALF_PI, 0, 0] });
  k.cone('plain', P.accents[0], [2.2, 1.6, 2.2], [0, h + 4.6, -0.8]);
};

export const greenhouse: Builder = (k) => {
  const w = 5.6;
  const d = 4;
  k.box('plain', P.white, [w, 0.6, d], [0, 0.3, 0]);
  k.box('glass', k.glass(), [w - 0.2, 2.2, d - 0.2], [0, 1.7, 0]);
  k.wedge('glass', P.glass[1], [d, 1.6, w], [0, 3.6, 0], { r: [0, HALF_PI, 0] });
  for (const x of [-w / 2, 0, w / 2]) k.box('plain', P.white, [0.15, 2.4, d + 0.05], [x, 1.8, 0], { noCollide: true });
  k.box('plain', P.leaf[0], [w - 1, 0.5, 1], [0, 0.85, 0], { noCollide: true });
};

export const glass_shop: Builder = (k) => {
  const w = 5.6;
  const d = 4.4;
  const h = 3.8;
  k.box('glass', k.glass(), [w, h, d], [0, h / 2, 0]);
  k.box('plain', P.white, [w + 0.3, 0.4, d + 0.3], [0, h + 0.2, 0]);
  k.box('plain', P.white, [w + 0.1, 0.4, d + 0.1], [0, 0.2, 0]);
  k.box('plain', k.accent(), [3, 0.8, 0.2], [0, h + 0.8, d / 2 - 0.1]);
  for (const x of [-w / 2, w / 2]) k.box('plain', P.white, [0.2, h, 0.2], [x, h / 2, d / 2], { noCollide: true });
};

export const ticket_booth: Builder = (k) => {
  k.cyl('glass', k.glass(), [3.4, 2.6, 3.4], [0, 1.6, 0]);
  k.cyl('plain', P.white, [3.6, 0.3, 3.6], [0, 0.15, 0]);
  k.cone('plain', k.accent(), [4.2, 1.8, 4.2], [0, 3.8, 0]);
  k.sphere('plain', P.accents[1], [0.6, 0.6, 0.6], [0, 4.9, 0]);
};

export const museum_dome: Builder = (k) => {
  k.cyl('plain', P.white, [12, 1.2, 12], [0, 0.6, 0]);
  k.sphere('glass', P.glass[0], [10.8, 10.8, 10.8], [0, 1.2, 0]);
  k.cyl('glass', P.glass[2], [2.4, 1.2, 2.4], [0, 7.2, 0]);
  k.box('glass', P.glass[1], [3.6, 3, 2.4], [0, 1.5, 5.6]);
  k.box('plain', P.white, [4, 0.4, 2.8], [0, 3.1, 5.6]);
  // fossil bones inside (decor)
  k.box('plain', P.white, [0.5, 0.5, 4], [0, 3, 0], { noCollide: true });
  k.box('plain', P.white, [0.4, 2.4, 0.4], [0, 1.8, 1.4], { noCollide: true });
  k.box('plain', P.white, [0.4, 2.4, 0.4], [0, 1.8, -1.4], { noCollide: true });
  k.collider([10.8, 6.6, 10.8], [0, 3.3, 0]);
  k.collider([3.6, 3, 2.4], [0, 1.5, 5.6]);
};

export const glass_office: Builder = (k) => {
  const floors = k.rng.int(4, 5);
  const w = 5.8;
  for (let f = 0; f < floors; f++) {
    k.box('glass', f % 2 ? P.glass[0] : P.glass[2], [w, 2.6, w], [0, 1.3 + f * 2.8, 0]);
    k.box('plain', P.white, [w + 0.25, 0.25, w + 0.25], [0, 2.7 + f * 2.8, 0]);
  }
  const top = floors * 2.8;
  k.box('plain', P.metal[0], [2, 1, 2], [0, top + 0.6, 0]);
  k.cyl('plain', P.accents[0], [0.15, 2, 0.15], [0, top + 2, 0], { noCollide: true });
};

export const habitat_dome: Builder = (k) => {
  k.cyl('metal', P.metal[1], [7, 0.8, 7], [0, 0.4, 0]);
  k.sphere('glass', k.glass(), [6.4, 6.4, 6.4], [0, 0.8, 0]);
  k.cyl('metal', P.metal[2], [1.6, 3, 1.6], [0, 1.2, 3.6], { r: [HALF_PI, 0, 0] });
  k.cyl('plain', P.accents[1], [1.8, 0.3, 1.8], [0, 1.2, 5.1], { r: [HALF_PI, 0, 0] });
  k.sphere('plain', P.leaf[1], [2.4, 1.6, 2.4], [0, 1.2, 0], { noCollide: true });
  k.collider([6.4, 4, 6.4], [0, 2, 0]);
};

function station(k: Kit, main: string, trim: string, emblem: string, vehicle: (k: Kit, x: number) => void): void {
  const w = 6.8;
  const d = 6;
  const h = 4.2;
  k.box('plain', main, [w, h, d], [0, h / 2, 0]);
  k.box('plain', P.white, [w + 0.3, 0.4, d + 0.3], [0, h + 0.2, 0]);
  // two open garage doors (dark openings) with a parked vehicle teaser
  for (const x of [-1.7, 1.7]) {
    k.box('plain', P.dark, [2.6, 2.8, 0.15], [x, 1.4, d / 2 + 0.03], { noCollide: true });
    k.box('plain', trim, [2.9, 0.3, 0.25], [x, 2.95, d / 2 + 0.08], { noCollide: true });
  }
  vehicle(k, -1.7);
  // tower with a shield emblem and a light
  k.box('plain', main, [2.2, 3, 2.2], [w / 2 - 1.1, h + 1.5, -d / 2 + 1.1]);
  k.sphere('glow', trim, [0.9, 0.9, 0.9], [w / 2 - 1.1, h + 3.4, -d / 2 + 1.1], { noCollide: true, tag: 'siren' });
  k.cyl('plain', P.shieldGold, [1.6, 0.2, 1.6], [0, h - 0.7, d / 2 + 0.12], { r: [HALF_PI, 0, 0], noCollide: true });
  k.cyl('plain', emblem, [1.1, 0.24, 1.1], [0, h - 0.7, d / 2 + 0.15], { r: [HALF_PI, 0, 0], noCollide: true });
}

export const fire_station: Builder = (k) => {
  station(k, P.fireRed, P.accents[1], P.white, (k2, x) => {
    k2.box('plain', P.fireRed, [1.5, 1.3, 2.6], [x, 0.95, 1.9], { noCollide: true });
    k2.box('plain', P.white, [1.3, 0.25, 2.2], [x, 1.7, 1.9], { noCollide: true });
  });
};

export const police_station: Builder = (k) => {
  station(k, P.policeBlue, P.white, P.shieldGold, (k2, x) => {
    k2.box('plain', P.white, [1.4, 0.9, 2.4], [x, 0.75, 1.9], { noCollide: true });
    k2.box('plain', P.policeBlue, [1.2, 0.6, 1.2], [x, 1.45, 1.9], { noCollide: true });
  });
};

// ---------- basic toys (§5.2): checkered toy blocks, every weapon breaks them ----------

/** A chunky toy fort: four walls, corner towers with battlements and a flag. Tough (×2 HP), 3 stages. */
export const toy_fort: Builder = (k) => {
  const wall = k.toy();
  const tower = k.toy();
  const w = 4.6;
  const h = 2.6;
  const t = 0.7;
  // 3: the front wall and one tower fall; 0: the rest stays for the break
  k.box('basic', wall, [w, h, t], [0, h / 2, -w / 2 + t / 2], { stage: 0 });
  k.box('basic', wall, [t, h, w], [-w / 2 + t / 2, h / 2, 0], { stage: 0 });
  k.box('basic', wall, [t, h, w], [w / 2 - t / 2, h / 2, 0], { stage: 0 });
  k.box('basic', wall, [w - 2.2, h, t], [0, h / 2, w / 2 - t / 2], { stage: 3 });
  k.box('plain', P.dark, [1.4, 1.8, 0.2], [0, 0.9, w / 2 + 0.02], { noCollide: true });
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
  corners.forEach(([cx, cz], i) => {
    const x = cx * (w / 2 - 0.2);
    const z = cz * (w / 2 - 0.2);
    k.box('basic', tower, [1.5, h + 1.2, 1.5], [x, (h + 1.2) / 2, z], { stage: i === 3 ? 3 : 0 });
    // 2: tower roofs; 1: battlement blocks
    k.cone('plain', k.accent(), [1.9, 1.3, 1.9], [x, h + 1.85, z], { stage: 2 });
  });
  for (let i = 0; i < 3; i++) {
    const x = -1.2 + i * 1.2;
    k.box('basic', tower, [0.6, 0.6, 0.6], [x, h + 0.3, -w / 2 + t / 2], { stage: 1 });
    k.box('basic', tower, [0.6, 0.6, 0.6], [-w / 2 + t / 2, h + 0.3, x], { stage: 1 });
    k.box('basic', tower, [0.6, 0.6, 0.6], [w / 2 - t / 2, h + 0.3, x], { stage: 1 });
  }
  k.cyl('plain', P.white, [0.12, 1.6, 0.12], [-w / 2 + 0.2, h + 2.9, -w / 2 + 0.2], { noCollide: true, stage: 1 });
  k.box('plain', k.accent(), [0.9, 0.55, 0.06], [-w / 2 + 0.65, h + 3.4, -w / 2 + 0.2], { noCollide: true, stage: 1 });
};

/** Stacked toy blocks: each stage knocks off a layer from the top. */
export const block_tower: Builder = (k) => {
  // 0: four big base blocks
  for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]] as const) {
    k.box('basic', k.toy(), [2.5, 2.2, 2.5], [x, 1.1, z], { stage: 0 });
  }
  // 3: second layer, turned a little so it reads as a wobbly stack
  for (const [x, z] of [[-1.1, 0], [1.1, 0]] as const) {
    k.box('basic', k.toy(), [2.1, 2, 4.4], [x, 3.2, z], { r: [0, 0.08, 0], stage: 3 });
  }
  // 2: two cubes and a bridge block
  k.box('basic', k.toy(), [1.9, 1.9, 1.9], [-1, 5.15, 0], { stage: 2 });
  k.box('basic', k.toy(), [1.9, 1.9, 1.9], [1, 5.15, 0], { stage: 2 });
  k.box('basic', k.toy(), [4.2, 0.7, 1.4], [0, 6.45, 0], { stage: 2 });
  // 1: a cylinder and a cone on the very top
  k.cyl('basic', k.toy(), [1.5, 1.4, 1.5], [0, 7.5, 0], { stage: 1 });
  k.cone('basic', k.toy(), [1.7, 1.4, 1.7], [0, 8.9, 0], { stage: 1 });
};

/** A chunky four-storey toy apartment block. Tough (×2 HP): roof bits, then the top floors come off. */
export const toy_apartment: Builder = (k) => {
  const w = 6;
  const fh = 2.4;
  const floors = 4;
  const body = k.toy();
  const trim = k.toy();
  for (let f = 0; f < floors; f++) {
    // 0: floors 1–2; 3: floor 3; 2: floor 4
    const stage = f < 2 ? 0 : f === 2 ? 3 : 2;
    k.box('basic', f % 2 ? trim : body, [w, fh, w], [0, fh / 2 + f * fh, 0], { stage });
    for (const x of [-1.6, 0, 1.6]) {
      k.box('plain', P.toyWindow, [1, 1.1, 0.12], [x, fh / 2 + f * fh, w / 2 + 0.05], { noCollide: true, stage });
    }
  }
  const top = floors * fh;
  // 1: rooftop water tank, aerial and corner blocks
  k.cyl('basic', trim, [1.6, 1.4, 1.6], [1.2, top + 0.7, -1.2], { stage: 1 });
  k.cone('plain', k.accent(), [1.9, 0.8, 1.9], [1.2, top + 1.8, -1.2], { stage: 1 });
  k.cyl('plain', P.white, [0.12, 1.8, 0.12], [-1.8, top + 0.9, 1.8], { noCollide: true, stage: 1 });
  for (const [x, z] of [[-w / 2 + 0.35, -w / 2 + 0.35], [w / 2 - 0.35, w / 2 - 0.35]] as const) {
    k.box('basic', body, [0.7, 0.7, 0.7], [x, top + 0.35, z], { stage: 1 });
  }
  k.box('plain', k.accent(), [1.6, 2, 0.15], [0, 1, w / 2 + 0.06], { noCollide: true });
};
