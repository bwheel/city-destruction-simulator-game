// Seed + level data → CityLayout (pure: no three/rapier). Same seed → identical city.
import { archetype, hpFor } from '../data/archetypes';
import type { LevelDef } from '../data/levels';
import { CAR_GAP_M, LANE_OFFSET, TRAIN_CAR_SPACING } from '../data/tuning';
import { Rng } from '../core/rng';
import { PALETTE as P } from '../render/palette';
import type { BuildOpts, Part } from './builders/kit';
import { Kit } from './builders/kit';
import { addEdge, addNode, type RoadGraph } from './roadGraph';
import { nearestS, pointAt, roundedRectLoop, wrapS, type TrackData } from './trackGraph';

export const ROAD_W = 6;
export const TRACK_OFFSET = 14;
export const TRACK_CORNER_R = 10;
export const MAGLEV_Y = 5;
const HALF_PI = Math.PI / 2;

export type MoverSpawn =
  | { kind: 'road'; edge: number; t: number; forward: boolean }
  | { kind: 'track'; track: string; train: number; car: number; s: number }
  | { kind: 'site'; loop: number; s: number };

export interface PlacedObject {
  archetype: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  seed: number;
  opts: BuildOpts;
  mover?: MoverSpawn;
  role?: 'barrier' | 'railBridge';
}

export interface CrossingData {
  track: string;
  s: number;
  x: number;
  z: number;
  barriers: number[];
  /** road edge the crossing sits on, and the parameter along it */
  edge: number;
  t: number;
}

export interface BridgeData {
  track: string;
  s0: number;
  s1: number;
  object: number;
}

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface CityLayout {
  levelId: string;
  seed: number;
  half: number;
  trackHalf: number;
  bounds: Rect;
  objects: PlacedObject[];
  scenery: Part[];
  roads: RoadGraph;
  tracks: TrackData[];
  siteLoops: TrackData[];
  crossings: CrossingData[];
  bridges: BridgeData[];
  /** where destroyed trains come back from (per track id) */
  tunnelS: Record<string, number>;
  /** footprints used for overlap tests (static objects only) */
  footprints: Array<Rect & { object: number }>;
  carTarget: number;
  ground: { color: string; grid: string; band: string; outside: string };
  zone: { kind: string; rect: Rect | null };
}

export function footprintRect(arch: string, x: number, z: number, rotY: number, pad = 0): Rect {
  const [w, d] = archetype(arch).footprint;
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  const hw = (w * c + d * s) / 2 + pad;
  const hd = (w * s + d * c) / 2 + pad;
  return { x0: x - hw, z0: z - hd, x1: x + hw, z1: z + hd };
}

export function rectsOverlap(a: Rect, b: Rect, eps = 0.01): boolean {
  return a.x0 < b.x1 - eps && a.x1 > b.x0 + eps && a.z0 < b.z1 - eps && a.z1 > b.z0 + eps;
}

/** Yaw so that local +Z (an object's front) faces direction (dx, dz). */
function faceYaw(dx: number, dz: number): number {
  return Math.atan2(dx, dz);
}

export interface GenerateOptions {
  trainPaint?: readonly string[];
}

export function generateCity(def: LevelDef, gen: GenerateOptions = {}): CityLayout {
  const rng = new Rng(def.seed);
  const N = def.gridSize;
  const B = def.blockSize;
  const H = (N * B) / 2;
  const T = H + TRACK_OFFSET;
  const inner = B - ROAD_W;
  const lotSize = inner / 2;
  const sc = new Kit(rng);
  const objects: PlacedObject[] = [];
  const occ: Rect[] = [];
  const footprints: Array<Rect & { object: number }> = [];
  const crossings: CrossingData[] = [];
  const bridges: BridgeData[] = [];
  const tracks: TrackData[] = [];
  const siteLoops: TrackData[] = [];
  const tunnelS: Record<string, number> = {};
  const roads: RoadGraph = { nodes: [], edges: [] };
  let seedCounter = def.seed * 1000;
  const nextSeed = (): number => ++seedCounter;

  const free = (r: Rect): boolean => !occ.some((o) => rectsOverlap(o, r));
  const reserve = (r: Rect): void => {
    occ.push(r);
  };

  function push(arch: string, x: number, z: number, rotY: number, extra: Partial<PlacedObject> = {}): number {
    const def2 = archetype(arch);
    const opts: BuildOpts = { ...(extra.opts ?? {}) };
    if (gen.trainPaint && (def2.moves === 'track')) opts.paint = gen.trainPaint;
    const idx = objects.length;
    objects.push({ archetype: arch, x, y: extra.y ?? 0, z, rotY, seed: nextSeed(), opts, ...(extra.mover ? { mover: extra.mover } : {}), ...(extra.role ? { role: extra.role } : {}) });
    return idx;
  }

  /** Place a static object if its footprint is free. Returns the index, or −1. */
  function place(arch: string, x: number, z: number, rotY: number, extra: Partial<PlacedObject> = {}, pad = 0.05): number {
    const r = footprintRect(arch, x, z, rotY, pad);
    if (!free(r)) return -1;
    reserve(r);
    const idx = push(arch, x, z, rotY, extra);
    footprints.push({ ...footprintRect(arch, x, z, rotY), object: idx });
    return idx;
  }

  // ---------- roads ----------
  const coords = Array.from({ length: N + 1 }, (_, i) => -H + i * B);
  const needsPlaza = def.landmarks.some((l) => l.at === 'center') && N % 2 === 0;
  const removed = (i: number, j: number): boolean => needsPlaza && i === N / 2 && j === N / 2;
  const nodeId: number[][] = [];
  for (let i = 0; i <= N; i++) {
    nodeId.push([]);
    for (let j = 0; j <= N; j++) nodeId[i]!.push(removed(i, j) ? -1 : addNode(roads, coords[i]!, coords[j]!));
  }
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const a = nodeId[i]![j]!;
      if (a < 0) continue;
      if (i < N && nodeId[i + 1]![j]! >= 0) addEdge(roads, a, nodeId[i + 1]![j]!);
      if (j < N && nodeId[i]![j + 1]! >= 0) addEdge(roads, a, nodeId[i]![j + 1]!);
    }
  }
  const mid = Math.floor(N / 2);
  const stubZ = coords[mid]!;
  const stubEdges: number[] = [];
  const stubSides: Array<1 | -1> = def.roads.stubs >= 2 ? [1, -1] : def.roads.stubs === 1 ? [1] : [];
  for (const side of stubSides) {
    const from = nodeId[side === 1 ? N : 0]![mid]!;
    const end = addNode(roads, side * (T + 7), stubZ, true);
    stubEdges.push(addEdge(roads, from, end));
  }
  // road scenery: one strip per edge, squares at nodes, dashes down the middle
  for (const e of roads.edges) {
    const a = roads.nodes[e.a]!;
    const b = roads.nodes[e.b]!;
    const horiz = Math.abs(b.x - a.x) > Math.abs(b.z - a.z);
    const len = e.length;
    const cx = (a.x + b.x) / 2;
    const cz = (a.z + b.z) / 2;
    sc.box('plain', P.road, horiz ? [len, 0.04, ROAD_W] : [ROAD_W, 0.04, len], [cx, 0.02, cz]);
    const dashes = Math.floor((len - ROAD_W) / 3);
    for (let d = 0; d < dashes; d++) {
      const f = (ROAD_W / 2 + 1.5 + d * 3) / len;
      const x = a.x + (b.x - a.x) * f;
      const z = a.z + (b.z - a.z) * f;
      sc.box('plain', P.roadDash, horiz ? [1.4, 0.02, 0.25] : [0.25, 0.02, 1.4], [x, 0.05, z]);
    }
    reserve(horiz ? { x0: Math.min(a.x, b.x), z0: cz - ROAD_W / 2, x1: Math.max(a.x, b.x), z1: cz + ROAD_W / 2 } : { x0: cx - ROAD_W / 2, z0: Math.min(a.z, b.z), x1: cx + ROAD_W / 2, z1: Math.max(a.z, b.z) });
  }
  for (const n of roads.nodes) {
    if (n.edges.length === 0) continue;
    sc.box('plain', P.road, [ROAD_W, 0.045, ROAD_W], [n.x, 0.022, n.z]);
    if (n.deadEnd) sc.cyl('plain', P.road, [ROAD_W * 1.6, 0.045, ROAD_W * 1.6], [n.x, 0.022, n.z]);
  }

  // ---------- tracks ----------
  let ground: TrackData | null = null;
  if (def.tracks.ground) {
    ground = roundedRectLoop('ground', 0, 0, T, T, TRACK_CORNER_R, 0, false);
    tracks.push(ground);
  }
  if (def.tracks.maglev) {
    const mh = def.tracks.ground ? T + 8 : T;
    tracks.push(roundedRectLoop('maglev', 0, 0, mh, mh, TRACK_CORNER_R, MAGLEV_Y, true));
  }

  // ---------- creek, bridges ----------
  let creekX = 0;
  const gaps: Array<{ track: string; s0: number; s1: number }> = [];
  const wantsRailBridge = def.landmarks.some((l) => l.at === 'creek-rail');
  if (def.creek) {
    creekX = Math.round(-H / 2 + 2);
    const zTop = -(H + 5);
    const zBot = -(T + 46);
    sc.box('plain', P.water, [5, 0.05, zTop - zBot], [creekX, 0.03, (zTop + zBot) / 2]);
    sc.cyl('plain', P.water, [8, 0.05, 6], [creekX, 0.035, zTop - 1]);
    reserve({ x0: creekX - 4, z0: zBot, x1: creekX + 4, z1: zTop + 2 });
    if (ground && wantsRailBridge) {
      const a = nearestS(ground, creekX - 5, -T).s;
      const b = nearestS(ground, creekX + 5, -T).s;
      gaps.push({ track: 'ground', s0: Math.min(a, b), s1: Math.max(a, b) });
    }
  }

  // ---------- track scenery (sleepers + rails, or elevated beams) ----------
  for (const t of tracks) {
    const myGaps = gaps.filter((g) => g.track === t.id);
    const pt = { x: 0, z: 0, yaw: 0 };
    const segs = Math.floor(t.length / 2);
    for (let i = 0; i < segs; i++) {
      const s = i * 2 + 1;
      if (myGaps.some((g) => s > g.s0 - 1 && s < g.s1 + 1)) continue;
      pointAt(t, s, pt);
      const cs = Math.cos(pt.yaw);
      const sn = Math.sin(pt.yaw);
      if (t.elevated) {
        sc.box('plain', P.metal[2], [2.8, 0.7, 2.05], [pt.x, t.y - 0.35, pt.z], { r: [0, pt.yaw, 0] });
        sc.box('glow', P.teal, [0.4, 0.08, 2.05], [pt.x, t.y + 0.04, pt.z], { r: [0, pt.yaw, 0] });
        if (i % 6 === 0) {
          const nearRoad = roads.edges.some((e) => {
            const a = roads.nodes[e.a]!;
            const b = roads.nodes[e.b]!;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const L2 = dx * dx + dz * dz || 1;
            const f = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / L2));
            return Math.hypot(pt.x - (a.x + dx * f), pt.z - (a.z + dz * f)) < ROAD_W / 2 + 1.2;
          });
          if (!nearRoad) sc.cyl('plain', P.metal[1], [1, t.y - 0.6, 1], [pt.x, (t.y - 0.6) / 2, pt.z]);
        }
      } else {
        for (const off of [-0.5, 0.5]) {
          sc.box('wood', P.sleeper, [2.4, 0.15, 0.4], [pt.x + sn * off, 0.075, pt.z + cs * off], { r: [0, pt.yaw, 0] });
        }
        for (const side of [-0.75, 0.75]) {
          sc.box('metal', P.rail, [0.14, 0.16, 2.05], [pt.x + cs * side, 0.23, pt.z - sn * side], { r: [0, pt.yaw, 0] });
        }
      }
    }
    // keep a clear corridor along every ground track
    if (!t.elevated) {
      for (let s = 0; s < t.length; s += 4) {
        pointAt(t, s, pt);
        reserve({ x0: pt.x - 2.6, z0: pt.z - 2.6, x1: pt.x + 2.6, z1: pt.z + 2.6 });
      }
    }
  }

  // ---------- tunnel hill (respawn portal) ----------
  if (ground) {
    const xt = -H / 2;
    sc.sphere('plain', '#5FB847', [15, 9, 13], [xt, 0, T]);
    sc.sphere('plain', '#6BC24A', [8, 5, 7], [xt + 2, 3.2, T + 1]);
    for (const dx of [-7.2, 7.2]) {
      sc.box('plain', '#9AA3B5', [0.8, 4.4, 4.4], [xt + dx, 2.2, T]);
      sc.box('plain', P.dark, [0.9, 3.4, 3.2], [xt + dx, 1.7, T]);
    }
    reserve({ x0: xt - 8, z0: T - 7, x1: xt + 8, z1: T + 7 });
    tunnelS.ground = nearestS(ground, xt, T).s;
  }
  for (const t of tracks) if (tunnelS[t.id] === undefined) tunnelS[t.id] = 0;

  // ---------- outside zone ----------
  const zoneRect: Rect | null = def.outside === 'none' ? null : { x0: T + 8, z0: -(H + 4), x1: T + 48, z1: H + 4 };
  if (zoneRect) {
    const zx = (zoneRect.x0 + zoneRect.x1) / 2;
    const zw = zoneRect.x1 - zoneRect.x0;
    const zd = zoneRect.z1 - zoneRect.z0;
    if (def.outside === 'site') {
      sc.box('plain', P.dirt, [zw, 0.03, zd], [zx, 0.012, 0]);
      siteLoops.push(roundedRectLoop('site', zx, 0, zw / 2 - 3, zd / 2 - 3, 6, 0, false));
      const loop = siteLoops[0]!;
      const pt = { x: 0, z: 0, yaw: 0 };
      for (let s = 0; s < loop.length; s += 3) {
        pointAt(loop, s, pt);
        sc.box('plain', '#B88555', [3.2, 0.03, 3.2], [pt.x, 0.03, pt.z], { r: [0, pt.yaw, 0] });
        reserve({ x0: pt.x - 2.4, z0: pt.z - 2.4, x1: pt.x + 2.4, z1: pt.z + 2.4 });
      }
    } else if (def.outside === 'launch') {
      sc.box('plain', '#D9D3C7', [zw, 0.03, zd], [zx, 0.012, 0]);
      sc.cyl('plain', '#BFB8AA', [16, 0.05, 16], [zx, 0.03, 0]);
      for (let i = 0; i < 4; i++) sc.box('plain', P.accents[1], [16, 0.06, 0.4], [zx, 0.04, -6 + i * 4]);
    } else if (def.outside === 'farm') {
      for (let i = 0; i < 6; i++) {
        sc.box('plain', i % 2 ? '#E9C46A' : '#9BD86A', [zw - 6, 0.03, 4], [zx, 0.015, zoneRect.z0 + 4 + i * 5]);
      }
    } else if (def.outside === 'park') {
      sc.box('plain', def.palette.outside, [zw, 0.02, zd], [zx, 0.01, 0]);
      // volcano mountain with a fountain on top (scenery, never lava)
      const vx = zx + 6;
      const vz = H / 2;
      sc.cone('plain', '#A0785A', [22, 13, 22], [vx, 6.5, vz]);
      sc.cone('plain', '#7FBF5A', [23, 4, 23], [vx, 2, vz]);
      sc.cyl('plain', P.water, [4, 0.6, 4], [vx, 11.8, vz]);
      sc.sphere('plain', '#8EDCFF', [2.4, 3.2, 2.4], [vx, 13.4, vz]);
      sc.sphere('plain', P.white, [1.2, 1.6, 1.2], [vx, 15, vz]);
      reserve({ x0: vx - 11, z0: vz - 11, x1: vx + 11, z1: vz + 11 });
      // footprint-shaped ponds
      const px = zx - 4;
      const pz = -H / 2;
      sc.cyl('plain', P.water, [7, 0.05, 9], [px, 0.035, pz]);
      for (const [dx, dz] of [[-3, 6], [0, 7], [3, 6]] as const) sc.cyl('plain', P.water, [2.2, 0.05, 2.6], [px + dx, 0.035, pz + dz]);
      reserve({ x0: px - 5, z0: pz - 5.5, x1: px + 5, z1: pz + 9 });
    }
  }

  // ---------- lots ----------
  interface Lot {
    bi: number;
    bj: number;
    x: number;
    z: number;
    sx: number;
    sz: number;
    used: boolean;
  }
  const lots: Lot[] = [];
  for (let bi = 0; bi < N; bi++) {
    for (let bj = 0; bj < N; bj++) {
      const bx = -H + B * (bi + 0.5);
      const bz = -H + B * (bj + 0.5);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) lots.push({ bi, bj, x: bx + (sx * lotSize) / 2, z: bz + (sz * lotSize) / 2, sx, sz, used: false });
    }
  }
  const lotYaw = (lot: Lot): number => (rng.chance(0.5) ? faceYaw(lot.sx, 0) : faceYaw(0, lot.sz));
  const blockLots = (bi: number, bj: number): Lot[] => lots.filter((l) => l.bi === bi && l.bj === bj);

  function placeInLot(arch: string, preferCentral = false): number {
    const cands = lots.filter((l) => !l.used);
    if (preferCentral) cands.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    else rng.shuffle(cands);
    for (const lot of cands.slice(0, preferCentral ? 12 : cands.length)) {
      const idx = place(arch, lot.x, lot.z, lotYaw(lot));
      if (idx >= 0) {
        lot.used = true;
        return idx;
      }
    }
    return -1;
  }

  // centre / block landmarks first (they need whole blocks)
  for (const lm of def.landmarks) {
    if (lm.at === 'center') {
      if (needsPlaza) {
        for (let bi = N / 2 - 1; bi <= N / 2; bi++) for (let bj = N / 2 - 1; bj <= N / 2; bj++) blockLots(bi, bj).forEach((l) => (l.used = true));
        sc.box('plain', '#E7E2D6', [2 * B - ROAD_W, 0.03, 2 * B - ROAD_W], [0, 0.015, 0]);
        place(lm.archetype, 0, 0, 0);
      } else {
        const c = Math.floor(N / 2);
        blockLots(c, c).forEach((l) => (l.used = true));
        place(lm.archetype, -H + B * (c + 0.5), -H + B * (c + 0.5), 0);
      }
    }
  }
  for (const lm of def.landmarks) {
    if (lm.at !== 'block') continue;
    for (let n = 0; n < (lm.count ?? 1); n++) {
      const blocks: Array<[number, number]> = [];
      for (let bi = 0; bi < N; bi++) for (let bj = 0; bj < N; bj++) if (blockLots(bi, bj).every((l) => !l.used)) blocks.push([bi, bj]);
      const [bi, bj] = rng.pick(blocks);
      blockLots(bi, bj).forEach((l) => (l.used = true));
      place(lm.archetype, -H + B * (bi + 0.5), -H + B * (bj + 0.5), faceYaw(0, 1));
    }
  }

  // good-guy stations
  placeInLot('fire_station');
  placeInLot('police_station');

  for (const lm of def.landmarks) {
    if (lm.at !== 'lot') continue;
    for (let n = 0; n < (lm.count ?? 1); n++) placeInLot(lm.archetype, archetype(lm.archetype).size === 'huge');
  }

  // train station on the +z side facing the track
  for (const lm of def.landmarks) {
    if (lm.at === 'station') place(lm.archetype, Math.round(H / 3), H + 7.5, 0);
  }

  // creek bridges
  for (const lm of def.landmarks) {
    if (lm.at === 'creek-rail' && def.creek && ground) {
      const r = footprintRect(lm.archetype, creekX, -T, HALF_PI);
      reserve(r);
      const idx = push(lm.archetype, creekX, -T, HALF_PI, { role: 'railBridge' });
      footprints.push({ ...r, object: idx });
      const g = gaps.find((x) => x.track === 'ground');
      if (g) bridges.push({ track: 'ground', s0: g.s0, s1: g.s1, object: idx });
    } else if (lm.at === 'creek-road' && def.creek) {
      const z = -(T + 9);
      const r = footprintRect(lm.archetype, creekX, z, HALF_PI);
      reserve(r);
      const idx = push(lm.archetype, creekX, z, HALF_PI);
      footprints.push({ ...r, object: idx });
    }
  }

  // ---------- band slots (between the outer road and the track) ----------
  interface Slot {
    x: number;
    z: number;
    yaw: number;
    side: number;
    i: number;
  }
  const bandSlots: Slot[] = [];
  const bandD = H + 7.5;
  const sides: Array<[number, number, number]> = [
    [0, 1, Math.PI],
    [0, -1, 0],
    [1, 0, -HALF_PI],
    [-1, 0, HALF_PI],
  ];
  sides.forEach(([sx, sz, yaw], side) => {
    let i = 0;
    for (let a = -H + 3; a <= H - 3; a += 7.5) {
      const x = sx !== 0 ? sx * bandD : a;
      const z = sz !== 0 ? sz * bandD : a;
      bandSlots.push({ x, z, yaw, side, i: i++ });
    }
  });

  function placeInBand(arch: string): number {
    for (const s of rng.shuffle(bandSlots.slice())) {
      const idx = place(arch, s.x, s.z, s.yaw);
      if (idx >= 0) return idx;
    }
    return -1;
  }

  /** A row of poles/pylons on one side, wired together. */
  function placeLine(arch: string, count: number): void {
    const order = rng.shuffle([0, 1, 2, 3]);
    for (const side of order) {
      const row = bandSlots.filter((s) => s.side === side);
      for (let start = 0; start + count <= row.length; start++) {
        const chosen = row.slice(start, start + count);
        const ok = chosen.every((s) => free(footprintRect(arch, s.x, s.z, 0, 0.05)));
        if (!ok) continue;
        chosen.forEach((s, k) => {
          const next = chosen[k + 1];
          const opts: BuildOpts = next ? { wireTo: [next.x - s.x, next.z - s.z] } : {};
          place(arch, s.x, s.z, 0, { opts });
        });
        return;
      }
    }
  }

  for (const lm of def.landmarks) {
    if (lm.at !== 'band') continue;
    if (lm.archetype === 'power_pole' || lm.archetype === 'power_pylon') placeLine(lm.archetype, lm.count ?? 1);
    else for (let n = 0; n < (lm.count ?? 1); n++) placeInBand(lm.archetype);
  }

  // ---------- outside slots ----------
  const outsideSlots: Slot[] = [];
  if (zoneRect) {
    const inset = def.outside === 'site' ? 10 : 5;
    let i = 0;
    for (let x = zoneRect.x0 + inset; x <= zoneRect.x1 - inset; x += 8) {
      for (let z = zoneRect.z0 + inset; z <= zoneRect.z1 - inset; z += 8) outsideSlots.push({ x, z, yaw: -HALF_PI, side: 4, i: i++ });
    }
  }
  function placeOutside(arch: string): number {
    if (arch === 'launch_rocket' && zoneRect) {
      const idx = place(arch, (zoneRect.x0 + zoneRect.x1) / 2, 0, 0);
      if (idx >= 0) return idx;
    }
    for (const s of rng.shuffle(outsideSlots.slice())) {
      const idx = place(arch, s.x + rng.range(-1, 1), s.z + rng.range(-1, 1), s.yaw + (rng.chance(0.5) ? 0 : Math.PI));
      if (idx >= 0) return idx;
    }
    return placeInBand(arch);
  }
  // big outside things first so they get room
  const outsideLms = def.landmarks.filter((l) => l.at === 'outside').sort((a, b) => archetype(b.archetype).footprint[0] - archetype(a.archetype).footprint[0]);
  for (const lm of outsideLms) for (let n = 0; n < (lm.count ?? 1); n++) placeOutside(lm.archetype);

  // ---------- level crossings ----------
  if (ground) {
    for (const [k, side] of stubSides.entries()) {
      const edge = stubEdges[k]!;
      const x = side * T;
      const s = nearestS(ground, x, stubZ).s;
      const bIn = push('crossing_barrier', x - side * 3.6, stubZ + side * 3.6, side === 1 ? HALF_PI : -HALF_PI, { role: 'barrier' });
      const bOut = push('crossing_barrier', x + side * 3.6, stubZ - side * 3.6, side === 1 ? -HALF_PI : HALF_PI, { role: 'barrier' });
      for (const b of [bIn, bOut]) {
        const o = objects[b]!;
        const r = footprintRect('crossing_barrier', o.x, o.z, o.rotY);
        reserve(r);
        footprints.push({ ...r, object: b });
      }
      const e = roads.edges[edge]!;
      const na = roads.nodes[e.a]!;
      const nb = roads.nodes[e.b]!;
      const t = (x - na.x) / (nb.x - na.x || 1);
      crossings.push({ track: 'ground', s, x, z: stubZ, barriers: [bIn, bOut], edge, t });
    }
  }

  // ---------- vehicles ----------
  // trains
  const trainsPerTrack: Record<string, number> = {};
  def.vehicleCounts.trains.forEach((t) => (trainsPerTrack[t.track] = (trainsPerTrack[t.track] ?? 0) + 1));
  const trainIndexOnTrack: Record<string, number> = {};
  def.vehicleCounts.trains.forEach((spec, ti) => {
    const track = tracks.find((t) => t.id === spec.track);
    if (!track) return;
    const k = trainIndexOnTrack[spec.track] ?? 0;
    trainIndexOnTrack[spec.track] = k + 1;
    const s0 = wrapS(track, track.length * (k / (trainsPerTrack[spec.track] ?? 1)) + track.length * 0.12);
    const pt = { x: 0, z: 0, yaw: 0 };
    for (let c = 0; c <= spec.cars; c++) {
      const s = wrapS(track, s0 - c * TRAIN_CAR_SPACING);
      pointAt(track, s, pt);
      push(c === 0 ? spec.engine : spec.car, pt.x, pt.z, pt.yaw, { y: track.y, mover: { kind: 'track', track: track.id, train: ti, car: c, s } });
    }
  });
  // site vehicles
  if (siteLoops.length) {
    const loop = siteLoops[0]!;
    const list: string[] = [];
    for (const [arch, n] of Object.entries(def.vehicleCounts.site)) for (let i = 0; i < n; i++) list.push(arch);
    rng.shuffle(list);
    const pt = { x: 0, z: 0, yaw: 0 };
    list.forEach((arch, i) => {
      const s = (loop.length * i) / list.length;
      pointAt(loop, s, pt);
      push(arch, pt.x, pt.z, pt.yaw, { mover: { kind: 'site', loop: 0, s } });
    });
  }
  // cars
  const carList: string[] = [];
  for (const [arch, n] of Object.entries(def.vehicleCounts.cars)) for (let i = 0; i < n; i++) carList.push(arch);
  rng.shuffle(carList);
  const carSpots: Array<{ edge: number; t: number; forward: boolean }> = [];
  const cityEdges = roads.edges.filter((e) => !stubEdges.includes(e.id));
  for (const arch of carList) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const e = rng.pick(cityEdges);
      const forward = rng.chance(0.5);
      const t = rng.range(0.3, 0.7);
      const clash = carSpots.some((c) => c.edge === e.id && c.forward === forward && Math.abs(c.t - t) * e.length < CAR_GAP_M + 4);
      if (clash) continue;
      carSpots.push({ edge: e.id, t, forward });
      const a = roads.nodes[e.a]!;
      const b = roads.nodes[e.b]!;
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      if (!forward) {
        dx = -dx;
        dz = -dz;
      }
      const x = a.x + (b.x - a.x) * t - dz * LANE_OFFSET;
      const z = a.z + (b.z - a.z) * t + dx * LANE_OFFSET;
      push(arch, x, z, Math.atan2(dx, dz), { mover: { kind: 'road', edge: e.id, t, forward } });
      break;
    }
  }

  // ---------- count budget, then fill lots ----------
  const isDestructible = (o: PlacedObject): boolean => archetype(o.archetype).material !== 'protected';
  const furnitureList: string[] = [];
  for (const [arch, n] of Object.entries(def.streetFurniture)) for (let i = 0; i < n; i++) furnitureList.push(arch);
  let budget = def.targetObjects - objects.filter(isDestructible).length - furnitureList.length;

  const freeLots = rng.shuffle(lots.filter((l) => !l.used));
  for (const lot of freeLots) {
    if (budget <= 0) break;
    if (rng.chance(0.1) && budget >= 2) {
      // a little park lot: a few small things
      const n = Math.min(budget, rng.int(2, 3));
      let placed = 0;
      for (const [dx, dz] of rng.shuffle([[-1, -1], [1, -1], [-1, 1], [1, 1]] as Array<[number, number]>)) {
        if (placed >= n) break;
        const arch = rng.weighted(def.smallWeights);
        const q = lotSize / 4;
        if (place(arch, lot.x + dx * q, lot.z + dz * q, lotYaw(lot)) >= 0) placed++;
      }
      if (placed > 0) {
        lot.used = true;
        budget -= placed;
        sc.box('plain', '#6FCF4F', [lotSize - 0.8, 0.02, lotSize - 0.8], [lot.x, 0.012, lot.z]);
      }
      continue;
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const arch = rng.weighted(def.archetypeWeights);
      if (place(arch, lot.x, lot.z, lotYaw(lot)) >= 0) {
        lot.used = true;
        budget--;
        break;
      }
    }
  }

  // street furniture at block corners
  for (const arch of furnitureList) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const bi = rng.int(0, N - 1);
      const bj = rng.int(0, N - 1);
      const cx = rng.chance(0.5) ? -1 : 1;
      const cz = rng.chance(0.5) ? -1 : 1;
      const x = -H + B * (bi + 0.5) + cx * (inner / 2 - 0.45);
      const z = -H + B * (bj + 0.5) + cz * (inner / 2 - 0.45);
      if (place(arch, x, z, faceYaw(cx, cz), {}, 0.02) >= 0) break;
    }
  }

  // extras in the band and outside until the target is reached
  budget = def.targetObjects - objects.filter(isDestructible).length;
  const extraSlots = rng.shuffle([...bandSlots, ...outsideSlots]);
  for (const s of extraSlots) {
    if (budget <= 0) break;
    const arch = rng.weighted(def.smallWeights);
    if (place(arch, s.x + rng.range(-1.5, 1.5), s.z + rng.range(-1.5, 1.5), s.yaw) >= 0) budget--;
  }

  // lawns and flower beds on empty lots (scenery)
  for (const lot of lots) {
    if (lot.used) continue;
    sc.box('plain', '#6FCF4F', [lotSize - 0.8, 0.02, lotSize - 0.8], [lot.x, 0.012, lot.z]);
    const c = rng.pick(P.accents);
    sc.box('plain', '#8A5A3B', [2.6, 0.3, 2.6], [lot.x, 0.15, lot.z]);
    for (let i = 0; i < 4; i++) sc.sphere('plain', c, [0.6, 0.6, 0.6], [lot.x + (i % 2 ? 0.6 : -0.6), 0.45, lot.z + (i < 2 ? 0.6 : -0.6)]);
  }

  // decorative hills far out
  const far = T + (zoneRect ? 56 : 26);
  for (const [hx, hz, r] of [[-T - 18, -T - 10, 12], [-T - 10, T + 20, 16], [far, -T - 14, 14], [far - 6, T + 18, 11]] as const) {
    sc.sphere('plain', '#6BC24A', [r * 2, r, r * 2], [hx, 0, hz]);
  }

  // ---------- bounds ----------
  let x0 = -T - 4;
  let x1 = T + 4;
  let z0 = -T - 4;
  let z1 = T + 4;
  for (const t of tracks) {
    for (let i = 0; i < t.xs.length; i++) {
      x0 = Math.min(x0, t.xs[i]! - 3);
      x1 = Math.max(x1, t.xs[i]! + 3);
      z0 = Math.min(z0, t.zs[i]! - 3);
      z1 = Math.max(z1, t.zs[i]! + 3);
    }
  }
  if (zoneRect) x1 = Math.max(x1, zoneRect.x1);
  for (const o of objects) {
    x0 = Math.min(x0, o.x - 4);
    x1 = Math.max(x1, o.x + 4);
    z0 = Math.min(z0, o.z - 4);
    z1 = Math.max(z1, o.z + 4);
  }

  return {
    levelId: def.id,
    seed: def.seed,
    half: H,
    trackHalf: T,
    bounds: { x0, z0, x1, z1 },
    objects,
    scenery: sc.parts,
    roads,
    tracks,
    siteLoops,
    crossings,
    bridges,
    tunnelS,
    footprints,
    carTarget: carList.length,
    ground: { color: def.palette.ground, grid: def.palette.grid, band: def.palette.band, outside: def.palette.outside },
    zone: { kind: def.outside, rect: zoneRect },
  };
}

/** Archetype ids of every destructible object (for the §6.3 invariant). */
export function destructibleArchetypes(layout: CityLayout): string[] {
  return layout.objects.map((o) => o.archetype).filter((a) => archetype(a).material !== 'protected');
}

/**
 * Share of meter value per material, in percent, as [basic, wood, glass, metal] (§7).
 * Meter value is maxHP × level multiplier, so within one level the share is by max HP.
 */
export function materialMix(layout: CityLayout): [number, number, number, number] {
  const sums = { basic: 0, wood: 0, glass: 0, metal: 0 } as Record<string, number>;
  let total = 0;
  for (const o of layout.objects) {
    const def = archetype(o.archetype);
    if (!(def.material in sums)) continue;
    const hp = hpFor(def);
    sums[def.material]! += hp;
    total += hp;
  }
  const pct = (m: string): number => (total ? (100 * sums[m]!) / total : 0);
  return [pct('basic'), pct('wood'), pct('glass'), pct('metal')];
}
