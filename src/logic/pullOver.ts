// Rescue sirens (§5.5): a car on a straight road eases out to the curb and brakes to a stop, so the
// rescue crew can drive down the middle without passing through it.
// Pure: the caller passes its CarState straight in, so nothing is allocated per frame.
import { CREW_REACH_M, CURB_LIMIT_M, LANE_OFFSET, PULL_OVER_GAP_M, YIELD_EASE_RATE, YIELD_STEER_MAX } from '../data/tuning';

type V3 = readonly [number, number, number];

export interface PullOverCar {
  /** distance of the car's centre from the road centre line (m) */
  lat: number;
  /** where this car parks: its centre's distance from the centre line (m), from pullOverLat() */
  latTarget: number;
  /** current speed (m/s) */
  cur: number;
}

const QUARTER = Math.PI / 2;
const near = (a: number, b: number): boolean => Math.abs(Math.abs(a) - b) < 0.1;

/**
 * Half-width (m) of a model across its local x axis (sideways for vehicles, which face +z).
 * Handles parts turned a quarter turn about y or z (wheels); small tilts are ignored.
 * Parts whose bottom is above `maxY` are skipped (a robot's raised arms pass over a car).
 */
export function halfWidth(parts: readonly { p: V3; s: V3; r?: V3 }[], maxY = Infinity): number {
  let m = 0;
  for (const part of parts) {
    if (part.p[1] - part.s[1] / 2 > maxY) continue;
    const rz = part.r?.[2] ?? 0;
    const ry = part.r?.[1] ?? 0;
    const across = near(rz, QUARTER) ? part.s[1] : near(ry, QUARTER) ? part.s[2] : part.s[0];
    m = Math.max(m, Math.abs(part.p[0]) + across / 2);
  }
  return m;
}

/** How far from the centre line a car of this half-width parks: just clear of the crew, never past the curb limit. */
export function pullOverLat(carHalfW: number): number {
  return Math.max(LANE_OFFSET, Math.min(CREW_REACH_M + PULL_OVER_GAP_M + carHalfW, CURB_LIMIT_M - carHalfW));
}

/**
 * One frame of pulling over. Updates `lat` and `cur` in place and returns the steering angle toward the curb
 * (radians, positive = toward the curb), clamped to ±YIELD_STEER_MAX.
 */
export function pullOverStep(car: PullOverCar, dt: number): number {
  if (dt <= 0) return 0;
  const k = 1 - Math.exp(-YIELD_EASE_RATE * dt);
  const prevLat = car.lat;
  car.lat += (car.latTarget - car.lat) * k;
  car.cur -= car.cur * k;
  if (Math.abs(car.latTarget - car.lat) < 1e-4) car.lat = car.latTarget;
  if (car.cur < 1e-3) car.cur = 0;
  const steer = (car.lat - prevLat) / dt / Math.max(car.cur, 1);
  return Math.max(-YIELD_STEER_MAX, Math.min(YIELD_STEER_MAX, steer));
}
