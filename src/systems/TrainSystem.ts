// Trains on closed-loop tracks (§5.5): crossings with barriers and bells, broken bridges, tumbling, respawns.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BridgeData, CityLayout, CrossingData, PlacedObject } from '../city/CityGenerator';
import type { CityObject } from '../city/CityObject';
import type { CityScene } from '../city/CityScene';
import { forwardDist, pointAt, wrapS, type TrackData } from '../city/trackGraph';
import type { EventBus } from '../core/events';
import { damp } from '../core/math';
import { CROSSING_TRIGGER_M, TRAIN_CAR_SPACING, TRAIN_HONK_EVERY_S, TRAIN_MAX_RESPAWNS, TRAIN_RESPAWN_S, TRAIN_SPEED, TRAIN_STOP_BEFORE_GAP_M } from '../data/tuning';
import type { DamageSystem } from './DamageSystem';
import type { TrafficSystem } from './TrafficSystem';

interface Train {
  index: number;
  track: TrackData;
  s: number;
  speed: number;
  cars: CityObject[];
  placed: PlacedObject[];
  respawnsLeft: number;
  deadT: number;
  honkT: number;
  stoppedAtGap: boolean;
}

const Y = new Vector3(0, 1, 0);

export class TrainSystem {
  trains: Train[] = [];
  private layout: CityLayout | null = null;
  private crossings: CrossingData[] = [];
  private bridges: BridgeData[] = [];
  private brokenHandled = new Set<number>();
  private barrierAngle = new Map<number, number>();
  private bellOn = false;
  private q = new Quaternion();
  private pt = { x: 0, z: 0, yaw: 0 };
  frozen = false;

  constructor(
    private readonly scene: CityScene,
    private readonly damage: DamageSystem,
    private readonly traffic: TrafficSystem,
    private readonly bus: EventBus,
  ) {}

  load(layout: CityLayout): void {
    this.layout = layout;
    this.crossings = layout.crossings;
    this.bridges = layout.bridges;
    this.brokenHandled.clear();
    this.barrierAngle.clear();
    this.trains = [];
    this.bellOn = false;
    const byTrain = new Map<number, CityObject[]>();
    for (const obj of this.scene.objects) {
      const m = obj.placed.mover;
      if (m?.kind !== 'track') continue;
      const list = byTrain.get(m.train) ?? [];
      list[m.car] = obj;
      byTrain.set(m.train, list);
    }
    for (const [index, cars] of byTrain) {
      const first = cars[0]!;
      const m = first.placed.mover as { kind: 'track'; track: string; s: number };
      const track = layout.tracks.find((t) => t.id === m.track);
      if (!track) continue;
      this.trains.push({ index, track, s: m.s, speed: TRAIN_SPEED, cars, placed: cars.map((c) => c.placed), respawnsLeft: TRAIN_MAX_RESPAWNS, deadT: 0, honkT: 0, stoppedAtGap: false });
      for (const c of cars) this.scene.wake(c);
    }
    for (const c of this.crossings) for (const b of c.barriers) {
      const obj = this.scene.objects[b];
      if (obj) {
        obj.tagX = new Map([['arm', new Matrix4()]]);
        this.barrierAngle.set(b, 1.35);
        this.setArm(obj, 1.35);
        this.scene.wake(obj);
      }
    }
  }

  private setArm(obj: CityObject, angle: number): void {
    // pivot at the post top (0, 1.4, 0), arm rotates up around local Z
    const m = obj.tagX?.get('arm');
    if (!m) return;
    m.makeTranslation(0, 1.4, 0).multiply(TMP_M.makeRotationZ(angle)).multiply(TMP_M2.makeTranslation(0, -1.4, 0));
  }

  private bridgeBroken(b: BridgeData): boolean {
    const o = this.scene.objects[b.object];
    return !o || !o.alive;
  }

  update(dt: number): void {
    if (!this.layout) return;
    // trains on a bridge when it breaks tumble (and count as destroyed)
    for (const b of this.bridges) {
      if (!this.bridgeBroken(b) || this.brokenHandled.has(b.object)) continue;
      this.brokenHandled.add(b.object);
      for (const t of this.trains) {
        if (t.track.id !== b.track) continue;
        t.cars.forEach((car, i) => {
          if (!car || !car.alive) return;
          const s = wrapS(t.track, t.s - i * TRAIN_CAR_SPACING);
          if (s > b.s0 - 2 && s < b.s1 + 2) {
            car.velocity.y = 3;
            this.damage.breakObject(car, car.pos.clone().setY(0), { catastrophe: true, push: 1.2 });
          }
        });
      }
    }

    if (!this.frozen) for (const t of this.trains) this.updateTrain(t, dt);

    // level crossings
    let anyDown = false;
    for (const c of this.crossings) {
      let near = false;
      for (const t of this.trains) {
        if (t.track.id !== c.track) continue;
        for (const car of t.cars) {
          if (car && car.alive && Math.hypot(car.pos.x - c.x, car.pos.z - c.z) < CROSSING_TRIGGER_M) near = true;
        }
      }
      const cs = this.traffic.crossingDown.get(c.edge);
      if (cs) cs.down = near;
      anyDown ||= near;
      for (const b of c.barriers) {
        const obj = this.scene.objects[b];
        if (!obj || !obj.alive) continue;
        const cur = this.barrierAngle.get(b) ?? 1.35;
        const next = damp(cur, near ? 0 : 1.35, 4, dt);
        this.barrierAngle.set(b, next);
        this.setArm(obj, next);
      }
    }
    if (anyDown !== this.bellOn) {
      this.bellOn = anyDown;
      this.bus.emit('crossingBell', { on: anyDown });
    }
  }

  private updateTrain(t: Train, dt: number): void {
    const alive = t.cars.filter((c) => c && c.alive);
    if (alive.length === 0) {
      t.deadT += dt;
      if (t.deadT >= TRAIN_RESPAWN_S && t.respawnsLeft > 0) this.respawn(t);
      return;
    }
    let target = TRAIN_SPEED;
    t.stoppedAtGap = false;
    // a broken bridge ahead: brake and stop 4 m before the gap
    for (const b of this.bridges) {
      if (b.track !== t.track.id || !this.bridgeBroken(b)) continue;
      const ahead = forwardDist(t.track, t.s + 2.4, b.s0);
      if (ahead < t.track.length / 2) {
        const stopIn = ahead - TRAIN_STOP_BEFORE_GAP_M;
        if (stopIn < 0.3) {
          target = 0;
          t.stoppedAtGap = true;
        } else target = Math.min(target, Math.sqrt(2 * 3 * stopIn));
      }
    }
    // keep away from the train ahead on the same track
    for (const o of this.trains) {
      if (o === t || o.track !== t.track) continue;
      const lastCar = o.cars.length - 1;
      const tail = wrapS(t.track, o.s - lastCar * TRAIN_CAR_SPACING - 3);
      const gap = forwardDist(t.track, t.s + 2.4, tail);
      if (o.cars.some((c) => c && c.alive) && gap < 14) target = Math.min(target, Math.max(0, (gap - 4) * 0.8));
    }
    t.speed = damp(t.speed, target, target < t.speed ? 3 : 1, dt);
    if (t.speed < 0.05 && target === 0) t.speed = 0;
    t.s = wrapS(t.track, t.s + t.speed * dt);
    if (t.stoppedAtGap && t.speed === 0) {
      t.honkT -= dt;
      if (t.honkT <= 0) {
        t.honkT = TRAIN_HONK_EVERY_S;
        const e = t.cars.find((c) => c && c.alive);
        if (e) this.bus.emit('trainHorn', { at: e.pos });
      }
    } else t.honkT = 0.5;

    t.cars.forEach((car, i) => {
      if (!car || !car.alive || car.lifted) return;
      const prevX = car.pos.x;
      const prevZ = car.pos.z;
      const s = wrapS(t.track, t.s - i * TRAIN_CAR_SPACING);
      pointAt(t.track, s, this.pt);
      const bob = car.def.hover ? 0.5 + Math.sin(s * 0.5) * 0.08 : 0;
      car.pos.set(this.pt.x, t.track.y + bob, this.pt.z);
      car.rotY = this.pt.yaw;
      if (car.body) {
        this.q.setFromAxisAngle(Y, car.rotY);
        car.body.setNextKinematicTranslation({ x: car.pos.x, y: car.pos.y, z: car.pos.z });
        car.body.setNextKinematicRotation({ x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w });
      }
      if (dt > 0) car.velocity.set((car.pos.x - prevX) / dt, 0, (car.pos.z - prevZ) / dt);
    });
  }

  private respawn(t: Train): void {
    t.respawnsLeft--;
    t.deadT = 0;
    const s0 = this.layout?.tunnelS[t.track.id] ?? 0;
    t.s = s0;
    t.speed = TRAIN_SPEED * 0.5;
    t.cars = t.placed.map((p, i) => {
      const s = wrapS(t.track, s0 - i * TRAIN_CAR_SPACING);
      pointAt(t.track, s, this.pt);
      const placed: PlacedObject = { ...p, x: this.pt.x, z: this.pt.z, rotY: this.pt.yaw };
      const obj = this.scene.spawn(placed);
      obj.respawned = true;
      this.scene.wake(obj);
      return obj;
    });
    const e = t.cars[0];
    if (e) this.bus.emit('trainHorn', { at: e.pos });
  }

  /** Is there a track within `maxDist` of (x, z)? Returns the nearest track and position. */
  get tracks(): TrackData[] {
    return this.layout?.tracks ?? [];
  }
}

const TMP_M = new Matrix4();
const TMP_M2 = new Matrix4();
