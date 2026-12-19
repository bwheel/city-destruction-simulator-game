// §5.2 object archetypes. Pure data: size class, material, minPower, break style, builder id.
import type { ObjectMaterial } from './materials';
import { HP_BASE_SMALL, HP_CLASS_FACTOR, HP_MULT_MAX, HP_TINY, STAGES_BY_SIZE } from './tuning';

export type SizeClass = 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'mega';
export type BreakStyle = 'pop' | 'splinter' | 'shatter' | 'crumple' | 'topple' | 'never';
export type MoverKind = 'none' | 'road' | 'track' | 'site';

export interface ArchetypeDef {
  id: string;
  name: string;
  material: ObjectMaterial;
  size: SizeClass;
  minPower: 1 | 2 | 3 | 4;
  breakStyle: BreakStyle;
  /** footprint (x, z) in metres for layout */
  footprint: readonly [number, number];
  moves: MoverKind;
  /** hover cars float, maglev runs on an elevated track */
  hover?: boolean;
  /** fuel tanks and the launch rocket burst into extra confetti */
  confettiBurst?: boolean;
  /** toughness within the size class (§5.1): HP × this, max ×3 */
  hpMult?: 1 | 1.5 | 2 | 3;
  /** damage stages before the break, 0–3 (§5.3); default from size */
  stages?: number;
  /** basic toys: build this archetype, then repaint it in toy-block colours */
  basicFrom?: string;
}

export const SIZE_CLASSES: readonly SizeClass[] = ['tiny', 'small', 'medium', 'large', 'huge', 'mega'];

/** HP per size class: tiny = 5, then 10 × 4^k for small..mega (§6.1). */
export function hpForSize(size: SizeClass): number {
  if (size === 'tiny') return HP_TINY;
  const k = SIZE_CLASSES.indexOf(size) - 1;
  return HP_BASE_SMALL * HP_CLASS_FACTOR ** k;
}

/** Max HP of an archetype: size-class HP × its toughness multiplier (§5.1). */
export function hpFor(def: Pick<ArchetypeDef, 'size' | 'hpMult'>): number {
  return Math.round(hpForSize(def.size) * Math.min(HP_MULT_MAX, def.hpMult ?? 1));
}

/** Damage stages before the break (§5.3). */
export function stagesFor(def: Pick<ArchetypeDef, 'size' | 'stages'>): number {
  return def.stages ?? STAGES_BY_SIZE[def.size];
}

/** The builder that makes this archetype's look (basic toys borrow another archetype's). */
export function builderId(def: Pick<ArchetypeDef, 'id' | 'basicFrom'>): string {
  return def.basicFrom ?? def.id;
}

/** size ordering helper: is `a` at most `b`? */
export function sizeAtMost(a: SizeClass, b: SizeClass): boolean {
  return SIZE_CLASSES.indexOf(a) <= SIZE_CLASSES.indexOf(b);
}

function a(
  id: string,
  name: string,
  material: ObjectMaterial,
  size: SizeClass,
  breakStyle: BreakStyle,
  footprint: readonly [number, number],
  extra: Partial<ArchetypeDef> = {},
): ArchetypeDef {
  return { id, name, material, size, minPower: 1, breakStyle, footprint, moves: 'none', ...extra };
}

const LIST: ArchetypeDef[] = [
  // BASIC toys: every weapon breaks them (§4.1). Built new, or repainted from another archetype.
  a('toy_fort', 'Toy fort', 'basic', 'medium', 'pop', [5.5, 5.5], { hpMult: 2, stages: 3 }),
  a('block_tower', 'Block tower', 'basic', 'large', 'pop', [6, 6], { hpMult: 1.5, stages: 3 }),
  a('toy_apartment', 'Toy apartment', 'basic', 'large', 'pop', [6.5, 6.5], { hpMult: 2, stages: 3 }),

  // WOOD
  a('fence', 'Fence', 'wood', 'tiny', 'splinter', [3.2, 0.5]),
  a('sawhorse', 'Sawhorse', 'wood', 'tiny', 'splinter', [1.6, 0.8]),
  a('bench', 'Bench', 'wood', 'tiny', 'splinter', [2, 0.8]),
  a('mailbox', 'Mailbox', 'wood', 'tiny', 'splinter', [0.6, 0.6]),
  a('power_pole', 'Power pole', 'wood', 'tiny', 'topple', [0.6, 0.6]),
  a('crossing_barrier', 'Crossing barrier', 'wood', 'tiny', 'splinter', [0.8, 0.8]),
  a('tree', 'Tree', 'wood', 'small', 'splinter', [2.6, 2.6]),
  a('fern', 'Giant fern', 'wood', 'small', 'splinter', [3, 3]),
  a('wood_car', 'Toy car', 'wood', 'small', 'pop', [1.8, 3.2], { moves: 'road' }),
  a('wood_engine', 'Train engine', 'wood', 'medium', 'pop', [2.2, 4.6], { moves: 'track' }),
  a('wood_traincar', 'Train car', 'wood', 'medium', 'pop', [2.2, 4.4], { moves: 'track' }),
  a('park_tram', 'Park tram', 'wood', 'medium', 'pop', [2.2, 4.6], { moves: 'track' }),
  a('cottage', 'Cottage', 'wood', 'medium', 'pop', [5.5, 5.5]),
  a('shop', 'Shop', 'wood', 'medium', 'pop', [6, 5]),
  a('playground', 'Playground', 'wood', 'medium', 'pop', [6.5, 6.5]),
  a('site_office', 'Site office', 'wood', 'medium', 'pop', [6, 3.5]),
  a('barn', 'Barn', 'wood', 'large', 'pop', [9, 7]),
  a('train_station', 'Train station', 'wood', 'large', 'pop', [12, 6]),
  a('wood_bridge', 'Wooden bridge', 'wood', 'large', 'pop', [4, 10]),
  a('clock_tower', 'Clock tower', 'wood', 'huge', 'topple', [6, 6], { minPower: 2 }),

  // GLASS
  a('traffic_light', 'Traffic light', 'glass', 'tiny', 'shatter', [0.6, 0.6]),
  a('street_lamp', 'Street lamp', 'glass', 'tiny', 'shatter', [0.6, 0.6]),
  a('bus_shelter', 'Bus shelter', 'glass', 'small', 'shatter', [3, 1.6]),
  a('phone_booth', 'Phone booth', 'glass', 'small', 'shatter', [1.4, 1.4]),
  a('moon_buggy', 'Moon buggy', 'glass', 'small', 'shatter', [2, 3], { moves: 'road' }),
  a('greenhouse', 'Greenhouse', 'glass', 'medium', 'shatter', [6, 4.5]),
  a('glass_shop', 'Glass shop', 'glass', 'medium', 'shatter', [6, 5]),
  a('ticket_booth', 'Ticket booth', 'glass', 'medium', 'shatter', [4, 4]),
  a('museum_dome', 'Fossil Museum', 'glass', 'large', 'shatter', [12, 12]),
  a('glass_office', 'Glass office tower', 'glass', 'large', 'shatter', [6.5, 6.5]),
  a('habitat_dome', 'Habitat dome', 'glass', 'large', 'shatter', [7, 7]),
  a('observation_tower', 'Observation tower', 'glass', 'huge', 'topple', [5, 5], { minPower: 2 }),
  a('control_tower', 'Control tower', 'glass', 'huge', 'topple', [6, 6], { minPower: 2 }),
  a('glass_spire', 'Glass spire', 'glass', 'huge', 'topple', [6.5, 6.5], { minPower: 2 }),

  // METAL
  a('metal_car', 'Metal car', 'metal', 'small', 'crumple', [1.8, 3.2], { moves: 'road' }),
  a('hover_car', 'Hover car', 'metal', 'small', 'crumple', [1.8, 3.2], { moves: 'road', hover: true }),
  a('girder_stack', 'Girder stack', 'metal', 'small', 'crumple', [4, 2]),
  a('satellite_dish', 'Satellite dish', 'metal', 'medium', 'crumple', [4, 4]),
  a('digger', 'Digger', 'metal', 'medium', 'crumple', [2.6, 4.6], { moves: 'site' }),
  a('dump_truck', 'Dump truck', 'metal', 'medium', 'crumple', [2.6, 4.8], { moves: 'site' }),
  a('bulldozer', 'Bulldozer', 'metal', 'medium', 'crumple', [2.8, 4.2], { moves: 'site' }),
  a('mixer_truck', 'Mixer truck', 'metal', 'medium', 'crumple', [2.6, 5], { moves: 'site' }),
  a('bus', 'Bus', 'metal', 'medium', 'crumple', [2.4, 6], { moves: 'road' }),
  a('fuel_truck', 'Fuel truck', 'metal', 'medium', 'crumple', [2.4, 5.4], { moves: 'road' }),
  a('maglev_car', 'Maglev car', 'metal', 'medium', 'crumple', [2.4, 4.8], { moves: 'track', hover: true }),
  a('water_tower', 'Water tower', 'metal', 'large', 'topple', [5, 5]),
  a('mobile_crane', 'Mobile crane', 'metal', 'large', 'crumple', [3.2, 8]),
  a('skyscraper_frame', 'Skyscraper frame', 'metal', 'large', 'topple', [7, 7]),
  a('radar_dish', 'Radar dish', 'metal', 'large', 'topple', [5, 5]),
  a('fuel_tank', 'Fuel tank', 'metal', 'large', 'crumple', [5.5, 5.5], { confettiBurst: true }),
  a('power_pylon', 'Power pylon', 'metal', 'large', 'topple', [3, 3]),
  a('tower_crane', 'Tower crane', 'metal', 'huge', 'topple', [4, 4], { minPower: 2 }),
  a('steel_bridge', 'Steel bridge', 'metal', 'huge', 'topple', [5, 14], { minPower: 2 }),
  a('robot_statue', 'Robot statue building', 'metal', 'huge', 'topple', [7, 7], { minPower: 2 }),
  a('launch_rocket', 'Launch rocket', 'metal', 'huge', 'topple', [7, 7], { minPower: 3, confettiBurst: true }),
  a('mega_tower', 'Mega Tower', 'metal', 'mega', 'topple', [12, 12], { minPower: 4 }),

  // PROTECTED good guys
  { id: 'fire_station', name: 'Fire station', material: 'protected', size: 'large', minPower: 4, breakStyle: 'never', footprint: [6.8, 6.4], moves: 'none' },
  { id: 'police_station', name: 'Police station', material: 'protected', size: 'large', minPower: 4, breakStyle: 'never', footprint: [6.8, 6.4], moves: 'none' },
];

const BASE: Record<string, ArchetypeDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));

/** A basic toy that reuses another archetype's builder, footprint and movement. */
function basic(id: string, name: string, from: string, size: SizeClass, extra: Partial<ArchetypeDef> = {}): ArchetypeDef {
  const src = BASE[from];
  if (!src) throw new Error(`basic ${id}: unknown base ${from}`);
  const d: ArchetypeDef = { id, name, material: 'basic', size, minPower: 1, breakStyle: 'pop', footprint: src.footprint, moves: src.moves, basicFrom: from, ...extra };
  if (src.hover) d.hover = true;
  return d;
}

const BASIC_REPAINTS: ArchetypeDef[] = [
  basic('basic_bench', 'Toy bench', 'bench', 'tiny'),
  basic('basic_mailbox', 'Toy mailbox', 'mailbox', 'tiny'),
  basic('basic_car', 'Toy-block car', 'wood_car', 'small'),
  basic('basic_kiosk', 'Toy kiosk', 'ticket_booth', 'small', { hpMult: 1.5 }),
  basic('basic_cottage', 'Toy cottage', 'cottage', 'medium'),
  basic('basic_shop', 'Toy shop', 'shop', 'medium'),
  basic('basic_traincar', 'Toy train car', 'wood_traincar', 'medium'),
  basic('basic_bus', 'Toy bus', 'bus', 'medium', { hpMult: 1.5 }),
  basic('basic_truck', 'Toy dump truck', 'dump_truck', 'medium', { hpMult: 1.5 }),
  basic('basic_barn', 'Toy barn', 'barn', 'large'),
  basic('basic_hover_car', 'Toy hover car', 'hover_car', 'small'),
  // Train Town's road bridge over the creek: a toy version so level 1 is mostly basic
  basic('basic_bridge', 'Toy bridge', 'steel_bridge', 'large', { hpMult: 1.5 }),
];

export const ARCHETYPES: Record<string, ArchetypeDef> = { ...BASE, ...Object.fromEntries(BASIC_REPAINTS.map((d) => [d.id, d])) };

export function archetype(id: string): ArchetypeDef {
  const def = ARCHETYPES[id];
  if (!def) throw new Error(`Unknown archetype: ${id}`);
  return def;
}
