// §7 levels. Pure data. Cities are generated from `seed` at load time.
import type { RescueVehicleId } from './rescue';
import { LEVEL_GOALS, STAR_FACTORS } from './tuning';

export type LevelId = 'train-town' | 'dino-park' | 'construction-zone' | 'space-port' | 'robot-city';
export const LEVEL_IDS: readonly LevelId[] = ['train-town', 'dino-park', 'construction-zone', 'space-port', 'robot-city'];

export type OutsideZone = 'farm' | 'park' | 'site' | 'launch' | 'none';
export type LandmarkPlace = 'center' | 'block' | 'lot' | 'band' | 'outside' | 'creek-rail' | 'creek-road' | 'station';

export interface LandmarkSpec {
  archetype: string;
  at: LandmarkPlace;
  count?: number;
}

export interface TrainSpec {
  engine: string;
  car: string;
  cars: number;
  track: 'ground' | 'maglev';
}

export interface LevelDef {
  id: LevelId;
  index: number;
  name: string;
  icon: 'train' | 'dino' | 'crane' | 'rocket' | 'robot';
  seed: number;
  gridSize: number;
  blockSize: number;
  themeId: string;
  palette: { ground: string; grid: string; band: string; outside: string };
  /** weighted fillers for building lots */
  archetypeWeights: Record<string, number>;
  /** weighted fillers for small spots (park lots, band, outside extras) */
  smallWeights: Record<string, number>;
  landmarks: LandmarkSpec[];
  /** approximate destructible object count (§7 table), including vehicles */
  targetObjects: number;
  roads: { stubs: number };
  tracks: { ground: boolean; maglev: boolean };
  creek: boolean;
  outside: OutsideZone;
  vehicleCounts: {
    cars: Record<string, number>;
    trains: TrainSpec[];
    site: Record<string, number>;
  };
  /** street furniture along the roads */
  streetFurniture: Record<string, number>;
  goal: number;
  starThresholds: readonly [number, number, number];
  musicTrackId: string;
  rescueReward: RescueVehicleId;
  /** target share of meter value per material [basic, wood, glass, metal] in percent (§7); checked by a test */
  materialMix: readonly [number, number, number, number];
}

function stars(goal: number): readonly [number, number, number] {
  return [Math.round(goal * STAR_FACTORS[0]), Math.round(goal * STAR_FACTORS[1]), Math.round(goal * STAR_FACTORS[2])];
}

export const LEVELS: readonly LevelDef[] = [
  {
    id: 'train-town', index: 1, name: 'Train Town', icon: 'train', seed: 1101, gridSize: 3, blockSize: 22, themeId: 'train',
    palette: { ground: '#7ED957', grid: '#6BC24A', band: '#8BE063', outside: '#A3E26B' },
    archetypeWeights: { basic_cottage: 6, basic_shop: 3, block_tower: 4, toy_fort: 2, cottage: 1 },
    smallWeights: { tree: 3, fence: 2, basic_bench: 3, basic_mailbox: 3 },
    landmarks: [
      { archetype: 'clock_tower', at: 'lot' },
      { archetype: 'train_station', at: 'station' },
      { archetype: 'basic_barn', at: 'outside' },
      { archetype: 'water_tower', at: 'band' },
      { archetype: 'wood_bridge', at: 'creek-rail' },
      { archetype: 'basic_bridge', at: 'creek-road' },
      { archetype: 'power_pole', at: 'band', count: 4 },
      { archetype: 'phone_booth', at: 'band' },
    ],
    targetObjects: 55,
    roads: { stubs: 2 },
    tracks: { ground: true, maglev: false },
    creek: true,
    outside: 'farm',
    vehicleCounts: { cars: { basic_car: 5, wood_car: 1 }, trains: [{ engine: 'wood_engine', car: 'basic_traincar', cars: 3, track: 'ground' }], site: {} },
    streetFurniture: { street_lamp: 2, traffic_light: 1 },
    goal: LEVEL_GOALS[0], starThresholds: stars(LEVEL_GOALS[0]), musicTrackId: 'train', rescueReward: 'tow-truck',
    materialMix: [70, 20, 5, 5],
  },
  {
    id: 'dino-park', index: 2, name: 'Dino Park', icon: 'dino', seed: 2202, gridSize: 4, blockSize: 20, themeId: 'dino',
    palette: { ground: '#86DB5C', grid: '#70C64B', band: '#94E36C', outside: '#9BD86A' },
    archetypeWeights: { basic_cottage: 4, basic_shop: 2, toy_fort: 3, block_tower: 2, basic_kiosk: 1, glass_shop: 2, greenhouse: 2, playground: 1 },
    smallWeights: { fern: 4, fence: 2, bus_shelter: 2, phone_booth: 1, basic_bench: 3, basic_mailbox: 2 },
    landmarks: [
      { archetype: 'museum_dome', at: 'block' },
      { archetype: 'observation_tower', at: 'lot' },
      { archetype: 'train_station', at: 'station' },
      { archetype: 'playground', at: 'outside', count: 2 },
      { archetype: 'fence', at: 'outside', count: 4 },
      { archetype: 'greenhouse', at: 'outside' },
    ],
    targetObjects: 80,
    roads: { stubs: 2 },
    tracks: { ground: true, maglev: false },
    creek: false,
    outside: 'park',
    vehicleCounts: {
      cars: { basic_car: 5, wood_car: 2, basic_bus: 1 },
      trains: [
        { engine: 'wood_engine', car: 'basic_traincar', cars: 2, track: 'ground' },
        { engine: 'park_tram', car: 'park_tram', cars: 1, track: 'ground' },
      ],
      site: {},
    },
    streetFurniture: { street_lamp: 4, traffic_light: 3 },
    goal: LEVEL_GOALS[1], starThresholds: stars(LEVEL_GOALS[1]), musicTrackId: 'dino', rescueReward: 'helicopter',
    materialMix: [55, 15, 25, 5],
  },
  {
    id: 'construction-zone', index: 3, name: 'Construction Zone', icon: 'crane', seed: 3303, gridSize: 4, blockSize: 22, themeId: 'construction',
    palette: { ground: '#8FD460', grid: '#7AC04E', band: '#9AD86E', outside: '#C99A6B' },
    archetypeWeights: { site_office: 3, basic_cottage: 3, basic_shop: 2, toy_apartment: 1, toy_fort: 2, basic_kiosk: 1, glass_shop: 2, glass_office: 1, girder_stack: 3, satellite_dish: 2 },
    smallWeights: { girder_stack: 3, sawhorse: 4, tree: 3, bus_shelter: 1 },
    landmarks: [
      { archetype: 'glass_office', at: 'lot', count: 2 },
      { archetype: 'water_tower', at: 'band' },
      { archetype: 'power_pylon', at: 'band', count: 3 },
      { archetype: 'tower_crane', at: 'outside', count: 2 },
      { archetype: 'skyscraper_frame', at: 'outside' },
      { archetype: 'mobile_crane', at: 'outside' },
      { archetype: 'girder_stack', at: 'outside', count: 3 },
      { archetype: 'site_office', at: 'outside' },
      { archetype: 'sawhorse', at: 'outside', count: 3 },
      { archetype: 'steel_bridge', at: 'creek-road' },
      { archetype: 'wood_bridge', at: 'creek-rail' },
    ],
    targetObjects: 110,
    roads: { stubs: 2 },
    tracks: { ground: true, maglev: false },
    creek: true,
    outside: 'site',
    vehicleCounts: {
      cars: { metal_car: 4, basic_car: 3, basic_bus: 1, bus: 1 },
      trains: [{ engine: 'wood_engine', car: 'basic_traincar', cars: 3, track: 'ground' }],
      site: { digger: 2, dump_truck: 1, basic_truck: 2, bulldozer: 1, mixer_truck: 1 },
    },
    streetFurniture: { street_lamp: 4, traffic_light: 3 },
    goal: LEVEL_GOALS[2], starThresholds: stars(LEVEL_GOALS[2]), musicTrackId: 'construction', rescueReward: 'crane-truck',
    materialMix: [40, 10, 10, 40],
  },
  {
    id: 'space-port', index: 4, name: 'Space Port', icon: 'rocket', seed: 4404, gridSize: 5, blockSize: 22, themeId: 'space',
    palette: { ground: '#9ED27A', grid: '#88BE66', band: '#B5D98F', outside: '#D9D3C7' },
    archetypeWeights: { habitat_dome: 4, glass_shop: 3, glass_office: 2, satellite_dish: 3, fuel_tank: 3, greenhouse: 2, toy_apartment: 1, block_tower: 1, toy_fort: 1, basic_kiosk: 1, basic_cottage: 1, cottage: 1 },
    smallWeights: { street_lamp: 2, phone_booth: 2, tree: 3, bus_shelter: 2 },
    landmarks: [
      { archetype: 'control_tower', at: 'lot' },
      { archetype: 'habitat_dome', at: 'lot', count: 2 },
      { archetype: 'launch_rocket', at: 'outside' },
      { archetype: 'fuel_tank', at: 'outside', count: 3 },
      { archetype: 'radar_dish', at: 'outside', count: 2 },
      { archetype: 'satellite_dish', at: 'outside', count: 2 },
      { archetype: 'radar_dish', at: 'band' },
    ],
    targetObjects: 150,
    roads: { stubs: 2 },
    tracks: { ground: false, maglev: true },
    creek: false,
    outside: 'launch',
    vehicleCounts: {
      cars: { moon_buggy: 5, fuel_truck: 3, metal_car: 2, basic_bus: 2 },
      trains: [{ engine: 'maglev_car', car: 'maglev_car', cars: 3, track: 'maglev' }],
      site: {},
    },
    streetFurniture: { street_lamp: 6, traffic_light: 4 },
    goal: LEVEL_GOALS[3], starThresholds: stars(LEVEL_GOALS[3]), musicTrackId: 'space', rescueReward: 'space-rover',
    materialMix: [25, 5, 40, 30],
  },
  {
    id: 'robot-city', index: 5, name: 'Robot City', icon: 'robot', seed: 5505, gridSize: 6, blockSize: 22, themeId: 'robot',
    palette: { ground: '#93D7A5', grid: '#7CC48F', band: '#A5DDB2', outside: '#B9E3C3' },
    archetypeWeights: { glass_office: 4, glass_shop: 3, cottage: 2, shop: 2, satellite_dish: 2, fuel_tank: 2, habitat_dome: 1, girder_stack: 1, toy_apartment: 1, basic_cottage: 1 },
    smallWeights: { tree: 4, street_lamp: 2, bus_shelter: 2, phone_booth: 1, bench: 2 },
    landmarks: [
      { archetype: 'mega_tower', at: 'center' },
      { archetype: 'robot_statue', at: 'lot', count: 3 },
      { archetype: 'glass_spire', at: 'lot', count: 2 },
      { archetype: 'skyscraper_frame', at: 'lot' },
      { archetype: 'train_station', at: 'station' },
      { archetype: 'power_pylon', at: 'band', count: 3 },
    ],
    targetObjects: 200,
    roads: { stubs: 2 },
    tracks: { ground: true, maglev: true },
    creek: false,
    outside: 'none',
    vehicleCounts: {
      cars: { hover_car: 6, basic_hover_car: 3, bus: 1, basic_bus: 1, metal_car: 4 },
      trains: [
        { engine: 'wood_engine', car: 'basic_traincar', cars: 3, track: 'ground' },
        { engine: 'maglev_car', car: 'maglev_car', cars: 3, track: 'maglev' },
      ],
      site: {},
    },
    streetFurniture: { street_lamp: 8, traffic_light: 6 },
    goal: LEVEL_GOALS[4], starThresholds: stars(LEVEL_GOALS[4]), musicTrackId: 'robot', rescueReward: 'helper-bot',
    materialMix: [15, 10, 30, 45],
  },
];

export function levelDef(id: LevelId): LevelDef {
  const def = LEVELS.find((l) => l.id === id);
  if (!def) throw new Error(`Unknown level: ${id}`);
  return def;
}

export function levelIndex(id: LevelId): number {
  return LEVEL_IDS.indexOf(id);
}
