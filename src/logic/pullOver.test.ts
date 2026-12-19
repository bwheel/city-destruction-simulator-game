import { describe, expect, it } from 'vitest';
import { build } from '../city/builders';
import { ARCHETYPES } from '../data/archetypes';
import { RESCUE_VEHICLES } from '../data/rescue';
import { CAR_SPEED, CREW_HALF_W, CREW_REACH_M, CURB_LIMIT_M, LANE_OFFSET, RESCUE_SCALE, YIELD_STEER_MAX } from '../data/tuning';
import { halfWidth, pullOverLat, pullOverStep } from './pullOver';

/** parts above this (m, scaled) pass over a toy car */
const CAR_TOP_M = 2.2;

describe('pullOverStep', () => {
  it('reaches the curb and stops within a second', () => {
    const car = { lat: LANE_OFFSET, latTarget: pullOverLat(1.1), cur: CAR_SPEED };
    for (let i = 0; i < 60; i++) pullOverStep(car, 1 / 60);
    expect(Math.abs(car.lat - car.latTarget)).toBeLessThan(0.05);
    expect(car.cur).toBeLessThan(0.1);
  });

  it('never steers past the limit, even when stopped', () => {
    for (const cur of [0, 0.2, CAR_SPEED]) {
      const car = { lat: LANE_OFFSET, latTarget: pullOverLat(1.3), cur };
      for (let i = 0; i < 90; i++) {
        const steer = pullOverStep(car, 1 / 60);
        expect(steer).toBeGreaterThanOrEqual(-YIELD_STEER_MAX - 1e-9);
        expect(steer).toBeLessThanOrEqual(YIELD_STEER_MAX + 1e-9);
      }
    }
  });

  it('leaves a parked car where it is', () => {
    const latTarget = pullOverLat(1.05);
    const car = { lat: latTarget, latTarget, cur: 0 };
    const steer = pullOverStep(car, 1 / 60);
    expect(car.lat).toBe(latTarget);
    expect(car.cur).toBe(0);
    expect(steer).toBe(0);
  });

  it('ignores a zero time step', () => {
    const car = { lat: LANE_OFFSET, latTarget: 3, cur: CAR_SPEED };
    expect(pullOverStep(car, 0)).toBe(0);
    expect(car.lat).toBe(LANE_OFFSET);
  });
});

describe('clearance', () => {
  it('measures a quarter-turned wheel by its width', () => {
    expect(halfWidth([{ p: [1, 0.5, 0], s: [1, 0.4, 1], r: [0, 0, Math.PI / 2] }])).toBeCloseTo(1.2);
  });

  it('every ground rescue vehicle fits inside CREW_HALF_W', () => {
    const ids = [...RESCUE_VEHICLES.filter((v) => !v.flies).map((v) => v.id as string), 'helper_bot_robot'];
    for (const id of ids) {
      const w = halfWidth(build(id, 1).parts, CAR_TOP_M / RESCUE_SCALE);
      expect(w, id).toBeLessThanOrEqual(CREW_HALF_W);
    }
  });

  it('every road car parks clear of the crew and within the curb limit', () => {
    for (const a of Object.values(ARCHETYPES)) {
      if (a.moves !== 'road') continue;
      const w = halfWidth(build(a.id, 1).parts);
      const lat = pullOverLat(w);
      expect(lat - w, a.id).toBeGreaterThanOrEqual(CREW_REACH_M + 0.1);
      expect(lat + w, a.id).toBeLessThanOrEqual(CURB_LIMIT_M + 1e-9);
    }
  });
});
