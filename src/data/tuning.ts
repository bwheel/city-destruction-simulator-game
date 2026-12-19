// Every magic number lives here (SPEC Appendix A). Pure data: no three/rapier imports.

export const PLAYER_LABEL = 'PLAYER 1';
export const GAME_VERSION = '1.0.0';

// §5.1 hit points
export const HP_TINY = 5;
export const HP_BASE_SMALL = 10;
export const HP_CLASS_FACTOR = 4;

// §4.3 weapons
export const TIER_DAMAGE_FACTOR = 4;
export const FAMILY_BASE_DAMAGE = { rocket: 10, laser: 8, rail: 15 } as const;
export const MAX_ROCKETS_IN_FLIGHT = 12;
export const ROCKET_FLIGHT_S = 0.35;
export const LASER_BEAM_S = 0.08;
export const BOLT_BEAM_S = 0.15;

// §6.1 scoring
export const LEVEL_MULTIPLIER_BASE = 2;
export const COMBO_WINDOW_S = 1.5;
/** [minimum chain length, multiplier] */
export const COMBO_BRACKETS: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [5, 2],
  [10, 3],
  [20, 5],
];

// §6.3 goals and stars
export const LEVEL_GOALS = [800, 2500, 7000, 20000, 55000] as const;
export const GOAL_MAX_FRACTION_OF_AVAILABLE = 0.6;
export const STAR_FACTORS = [1.0, 1.5, 2.2] as const;

// §2 level phases
export const INTRO_S = 4;
export const BONUS_TIME_S = 30;
export const RESCUE_SKIP_AFTER_S = 3;
export const RESCUE_MAX_S = 18;

// §5.3 damage states
export const DEBRIS_CRUSH_MAX = 20;
export const DEBRIS_CRUSH_POWER = 1;
export const DEBRIS_CRUSH_FORCE_THRESHOLD = 900;
export const DEBRIS_CRUSH_COOLDOWN_S = 0.4;
export const WOBBLE_S = 0.25;

// §5.3 any-weapon objects (basic toys) and stages of destruction
export const STAGES_BY_SIZE = { tiny: 0, small: 1, medium: 2, large: 3, huge: 3, mega: 3 } as const;
export const STAGE_LEAN_DEG = [0, 2, 4, 6] as const;
export const STAGE_DARKEN = [0, 0.05, 0.1, 0.15] as const;
/** the biggest parts holding this share of the volume stay for the final break */
export const STAGE_CORE_VOLUME_FRACTION = 0.4;
export const STAGE_SMOKE_PUFF_EVERY_S = 2;
/** stage 3: dizzy stars and a small idle wobble */
export const STAGE_DIZZY_EVERY_S = 0.35;
export const STAGE_IDLE_WOBBLE_EVERY_S = 1.3;
export const VEHICLE_STAGE_SPEED = [1, 0.8, 0.65, 0.5] as const;
export const HP_MULT_MAX = 3;
/** percentage points, test only */
export const MATERIAL_MIX_TOLERANCE = 10;

// §11.6 debris lifecycle
export const DEBRIS_SETTLE_S = 4;
export const RUBBLE_LIFETIME_S = 20;
export const GLASS_SHARD_LIFETIME_S = 2;
export const DESPAWN_SHRINK_S = 0.3;
export const DEBRIS_MAX_SPEED = 30;
export const TOPPLE_MAX_S = 2.2;

// §2, §9.2 hints
export const HINT_IDLE_S = 10;
export const CATASTROPHE_HINT_S = 25;
export const SLOW_LEVEL_BOOST_S = 240;
export const SLOW_LEVEL_RECHARGE_FACTOR = 2;
export const MISMATCH_VOICE_REPEAT = 3;

// §10 save
export const AUTOSAVE_INTERVAL_S = 10;
export const SAVE_DEBOUNCE_MS = 1000;

// §11.6 performance
export const PERF_DOWN_MS = 18;
export const PERF_UP_MS = 12;
export const PERF_DOWN_HOLD_S = 3;
export const PERF_UP_HOLD_S = 15;
export const DEFAULT_QUALITY = 'medium' as const;
export const PHYSICS_DT = 1 / 60;
export const PHYSICS_MAX_SUBSTEPS = 2;

// §8.1 accessibility
export const MAX_FLASH_HZ = 3;

// §5.5 moving things
export const CAR_SPEED = 6;
export const CAR_GAP_M = 5;
export const CAR_RESPAWN_S = 5;
export const INTERSECTION_RADIUS = 3.6;
export const LANE_OFFSET = 1.4;
/** toy rescue vehicles are drawn bigger than city traffic so they read from the default camera (§2).
 *  Was 1.7; 1.5 leaves room for a pulled-over car beside the crew on a 6 m road (CREW_REACH_M). */
export const RESCUE_SCALE = 1.5;
/** widest half-width (m, unscaled) of any ground rescue vehicle below car height; checked against the models in pullOver.test.ts */
export const CREW_HALF_W = 1.36;
/** how far the crew reaches either side of the road centre line while driving in (m) */
export const CREW_REACH_M = CREW_HALF_W * RESCUE_SCALE;
/** rescue sirens: gap (m) between a pulled-over car and the crew */
export const PULL_OVER_GAP_M = 0.15;
/** a pulled-over car's outer edge stays within this distance of the centre line (m): road 3 m + 1.8 m up on the curb */
export const CURB_LIMIT_M = 4.8;
export const YIELD_EASE_RATE = 6;
/** largest angle (rad) a car turns toward the curb while pulling over */
export const YIELD_STEER_MAX = 0.35;
/** head start (s) the cars get before the first rescue vehicle moves */
export const YIELD_LEAD_S = 0.8;
/** debug overlay: a city car whose centre is this close to a ground rescue vehicle's counts as overlapping */
export const RESCUE_OVERLAP_CHECK_M = 2.5;
export const TRAIN_SPEED = 7;
export const TRAIN_CAR_SPACING = 5.2;
export const CROSSING_TRIGGER_M = 15;
export const TRAIN_STOP_BEFORE_GAP_M = 4;
export const TRAIN_HONK_EVERY_S = 4;
export const TRAIN_RESPAWN_S = 15;
export const TRAIN_MAX_RESPAWNS = 2;

// §3 camera
export const CAMERA_FOV = 45;
export const CAMERA_PITCH_DEG = 55;
export const CAMERA_YAW_DEG = 45;
export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 1.2;
export const CAMERA_FOLLOW_FRACTION = 0.2;

// §6.4 unlock presentation
export const UNLOCK_SLOWMO_S = 1;
export const UNLOCK_SLOWMO_SCALE = 0.25;

// §9 UI
export const HUD_HZ = 30;
export const MAX_POINT_POPS = 20;
/** hover this long before a button explains itself (picture bubble + voice) */
export const HOVER_EXPLAIN_DELAY_S = 0.4;
/** each button's voice line plays once per session, so it never nags */
export const HOVER_VOICE_ONCE = true;
/** sparkle trails from breaks into the Boom Meter for the first N breaks of each level */
export const METER_TRAIL_BREAKS = 5;
export const METER_TRAIL_S = 0.7;
/** level start: the Boom Meter's flag waves and an arrow points at it */
export const METER_GOAL_CUE_S = 2.4;
/** results screen: seconds per Next Toy ring segment */
export const RESULTS_RING_STEP_S = 0.9;

// Catastrophe recharge: each level starts with every unlocked catastrophe charged (SPEC §4.4 note).
export const CATASTROPHE_START_CHARGED = true;

// Rescue
/** siren light flashes per second (photosensitivity: ≤ 3 Hz) */
export const SIREN_HZ = 2.5;
