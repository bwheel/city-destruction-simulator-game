// Cars on the road graph (§5.5): lanes, spacing, one-car-at-a-time intersections, crossings, respawns.
// When the rescue sirens start (rescueStarted), cars pull over to the curb and wait until the next level loads.
// Also site-loop vehicles (Construction Zone) and ambient part animations (radar spin, mixer drums).
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { CityLayout, PlacedObject } from '../city/CityGenerator';
import type { CityObject } from '../city/CityObject';
import type { CityScene } from '../city/CityScene';
import { otherEnd, type RoadGraph } from '../city/roadGraph';
import { pointAt, wrapS, type TrackData } from '../city/trackGraph';
import { CAR_GAP_M, CAR_RESPAWN_S, CAR_SPEED, INTERSECTION_RADIUS, LANE_OFFSET, VEHICLE_STAGE_SPEED } from '../data/tuning';
import { damp } from '../core/math';
import type { EventBus } from '../core/events';
import { halfWidth, pullOverLat, pullOverStep } from '../logic/pullOver';

interface CarState {
  kind: 'car';
  from: number;
  to: number;
  edge: number;
  d: number;
  len: number;
  speed: number;
  turning: boolean;
  // quadratic bezier for the turn
  p0x: number; p0z: number; p1x: number; p1z: number; p2x: number; p2z: number;
  tt: number;
  tlen: number;
  nextEdge: number;
  nextTo: number;
  reserved: number;
  bob: number;
  cur: number;
  /** centre's distance from the road centre line (m): LANE_OFFSET in lane, latTarget when pulled over */
  lat: number;
  /** where this car parks for the rescue crew (pullOverLat of its half-width) */
  latTarget: number;
}

interface SiteState {
  kind: 'site';
  loop: TrackData;
  s: number;
  speed: number;
  phase: number;
}

const Y = new Vector3(0, 1, 0);

function stageSpeed(obj: CityObject): number {
  return VEHICLE_STAGE_SPEED[Math.min(obj.stage, VEHICLE_STAGE_SPEED.length - 1)] ?? 1;
}

export class TrafficSystem {
  private cars: CityObject[] = [];
  private site: CityObject[] = [];
  private ambient: CityObject[] = [];
  private reservations = new Map<number, number>();
  private roads: RoadGraph = { nodes: [], edges: [] };
  private layout: CityLayout | null = null;
  private target = 0;
  private respawnTimers: number[] = [];
  private carKinds: string[] = [];
  /** crossings: edge id → { t along edge, down } */
  crossingDown = new Map<number, { t: number; down: boolean }>();
  private time = 0;
  private q = new Quaternion();
  private p = new Vector3();
  frozen = false;
  /** rescue sirens are on: cars pull over and wait, no respawns (§5.5) */
  yielding = false;

  constructor(
    private readonly scene: CityScene,
    bus: EventBus,
  ) {
    // lives as long as Game, so it never unsubscribes
    bus.on('rescueStarted', () => {
      this.yielding = true;
    });
  }

  load(layout: CityLayout): void {
    this.layout = layout;
    this.roads = layout.roads;
    this.yielding = false;
    this.cars = [];
    this.site = [];
    this.ambient = [];
    this.reservations.clear();
    this.respawnTimers = [];
    this.crossingDown.clear();
    for (const c of layout.crossings) this.crossingDown.set(c.edge, { t: c.t, down: false });
    this.carKinds = [];
    for (const obj of this.scene.objects) {
      const m = obj.placed.mover;
      if (m?.kind === 'road') {
        this.initCar(obj, m.edge, m.t, m.forward);
        this.carKinds.push(obj.archetype);
      } else if (m?.kind === 'site') {
        const loop = layout.siteLoops[m.loop];
        if (loop) {
          obj.mover = { kind: 'site', loop, s: m.s, speed: 3.4, phase: Math.random() * 6 } satisfies SiteState;
          this.site.push(obj);
          this.scene.wake(obj);
        }
      }
      if (obj.parts.some((p) => p.part.tag === 'spin')) {
        obj.tagX = new Map([['spin', new Matrix4()]]);
        this.ambient.push(obj);
        this.scene.wake(obj);
      }
    }
    this.target = this.cars.length;
  }

  private initCar(obj: CityObject, edgeId: number, t: number, forward: boolean): void {
    const e = this.roads.edges[edgeId]!;
    const from = forward ? e.a : e.b;
    const to = forward ? e.b : e.a;
    const st: CarState = {
      kind: 'car',
      from,
      to,
      edge: edgeId,
      d: t * e.length,
      len: e.length,
      speed: CAR_SPEED * (0.85 + Math.random() * 0.3),
      turning: false,
      p0x: 0, p0z: 0, p1x: 0, p1z: 0, p2x: 0, p2z: 0,
      tt: 0,
      tlen: 1,
      nextEdge: -1,
      nextTo: -1,
      reserved: -1,
      bob: Math.random() * 6,
      cur: 0,
      lat: LANE_OFFSET,
      latTarget: pullOverLat(halfWidth(obj.parts.map((pi) => pi.part))),
    };
    if (!forward) st.d = (1 - t) * e.length;
    obj.mover = st;
    this.cars.push(obj);
    this.scene.wake(obj);
  }

  /** Lane point at distance d along edge (from → to), lat metres right of the centre line. */
  private lanePoint(from: number, to: number, d: number, out: Vector3, lat = LANE_OFFSET): Vector3 {
    const a = this.roads.nodes[from]!;
    const b = this.roads.nodes[to]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const dx = (b.x - a.x) / len;
    const dz = (b.z - a.z) / len;
    return out.set(a.x + dx * d - dz * lat, 0, a.z + dz * d + dx * lat);
  }

  private chooseNext(st: CarState): { edge: number; to: number } {
    const node = this.roads.nodes[st.to]!;
    const options = node.edges.filter((e) => e !== st.edge);
    if (options.length === 0) return { edge: st.edge, to: st.from }; // dead end: U-turn
    const edge = options[Math.floor(Math.random() * options.length)]!;
    return { edge, to: otherEnd(this.roads, edge, st.to) };
  }

  private blockedAhead(obj: CityObject, st: CarState): boolean {
    for (const other of this.cars) {
      if (other === obj || !other.alive) continue;
      const o = other.mover as CarState;
      if (o.edge === st.edge && o.from === st.from && !o.turning) {
        const gap = o.d - st.d;
        if (gap > 0 && gap < CAR_GAP_M + 1) return true;
      }
    }
    return false;
  }

  private nextEdgeEntryBlocked(nextEdge: number, from: number): boolean {
    for (const other of this.cars) {
      if (!other.alive) continue;
      const o = other.mover as CarState;
      if (o.edge === nextEdge && o.from === from && !o.turning && o.d < INTERSECTION_RADIUS + CAR_GAP_M) return true;
    }
    return false;
  }

  update(dt: number): void {
    this.time += dt;
    for (const obj of this.ambient) {
      if (!obj.alive || !obj.tagX) continue;
      obj.tagX.get('spin')!.makeRotationY(this.time * 0.8);
    }
    if (this.frozen) return;
    for (const obj of this.cars) if (obj.alive && !obj.lifted) this.updateCar(obj, dt);
    for (const obj of this.site) if (obj.alive && !obj.lifted) this.updateSite(obj, dt);
    if (this.yielding) return; // no new cars while the rescue runs
    // respawns: keep the car count near the target
    const alive = this.cars.filter((c) => c.alive).length;
    const pending = this.respawnTimers.length;
    if (alive + pending < this.target) this.respawnTimers.push(CAR_RESPAWN_S);
    for (let i = this.respawnTimers.length - 1; i >= 0; i--) {
      this.respawnTimers[i]! -= dt;
      if (this.respawnTimers[i]! <= 0) {
        if (this.spawnReplacement()) this.respawnTimers.splice(i, 1);
        else this.respawnTimers[i] = 1;
      }
    }
    // free reservations held by broken cars
    for (const [node, id] of this.reservations) {
      const o = this.scene.objects[id];
      if (!o || !o.alive) this.reservations.delete(node);
    }
  }

  private updateCar(obj: CityObject, dt: number): void {
    const st = obj.mover as CarState;
    const prevX = obj.pos.x;
    const prevZ = obj.pos.z;
    // a damaged car limps (§5.3); cars behind keep their gap, so they slow down too
    let target = st.speed * stageSpeed(obj);
    // rescue sirens: a car on a straight road pulls over where it is; one mid-turn finishes the turn first
    const pullOver = this.yielding && !st.turning;
    if (!st.turning && !pullOver) {
      if (this.blockedAhead(obj, st)) target = 0;
      // level crossing: stop before the barrier
      const cr = this.crossingDown.get(st.edge);
      if (cr && cr.down) {
        const crossD = (st.from === this.roads.edges[st.edge]!.a ? cr.t : 1 - cr.t) * st.len;
        const before = crossD - st.d;
        if (before > 0 && before < 9) target = 0;
      }
      const endD = st.len - (this.roads.nodes[st.to]!.deadEnd ? 1.5 : INTERSECTION_RADIUS);
      if (st.d >= endD - 0.05) {
        // ask for the intersection
        if (st.nextEdge < 0) {
          const n = this.chooseNext(st);
          st.nextEdge = n.edge;
          st.nextTo = n.to;
        }
        const holder = this.reservations.get(st.to);
        const deadEnd = this.roads.nodes[st.to]!.deadEnd;
        if ((holder === undefined || holder === obj.id || deadEnd) && !this.nextEdgeEntryBlocked(st.nextEdge, st.to)) {
          if (!deadEnd) this.reservations.set(st.to, obj.id);
          st.reserved = deadEnd ? -1 : st.to;
          this.beginTurn(st);
        } else {
          target = 0;
        }
      }
    }
    let steer = 0;
    if (pullOver) steer = pullOverStep(st, dt);
    else st.cur = damp(st.cur, target, 4, dt);
    const speed = st.cur;
    if (st.turning) {
      st.tt += (Math.max(speed, 1.5) * dt) / st.tlen;
      const t = Math.min(1, st.tt);
      const u = 1 - t;
      const x = u * u * st.p0x + 2 * u * t * st.p1x + t * t * st.p2x;
      const z = u * u * st.p0z + 2 * u * t * st.p1z + t * t * st.p2z;
      const tx = 2 * u * (st.p1x - st.p0x) + 2 * t * (st.p2x - st.p1x);
      const tz = 2 * u * (st.p1z - st.p0z) + 2 * t * (st.p2z - st.p1z);
      obj.pos.x = x;
      obj.pos.z = z;
      obj.rotY = Math.atan2(tx, tz);
      if (t >= 1) {
        const oldFrom = st.to;
        st.from = oldFrom;
        st.to = st.nextTo;
        st.edge = st.nextEdge;
        st.len = this.roads.edges[st.edge]!.length;
        st.d = this.roads.nodes[oldFrom]!.deadEnd ? 1.5 : INTERSECTION_RADIUS;
        st.turning = false;
        st.nextEdge = -1;
        if (st.reserved >= 0 && this.reservations.get(st.reserved) === obj.id) this.reservations.delete(st.reserved);
        st.reserved = -1;
      }
    } else {
      st.d += speed * dt;
      const endD = st.len - (this.roads.nodes[st.to]!.deadEnd ? 1.5 : INTERSECTION_RADIUS);
      if (st.d > endD) st.d = endD;
      this.lanePoint(st.from, st.to, st.d, this.p, st.lat);
      obj.pos.x = this.p.x;
      obj.pos.z = this.p.z;
      const a = this.roads.nodes[st.from]!;
      const b = this.roads.nodes[st.to]!;
      // lanePoint pushes lat along (-dz, dx); turning toward that side lowers rotY
      obj.rotY = Math.atan2(b.x - a.x, b.z - a.z) - steer;
    }
    st.bob += dt * 3;
    obj.pos.y = obj.def.hover ? 1.3 + Math.sin(st.bob) * 0.25 : 0;
    this.commit(obj, prevX, prevZ, dt);
  }

  private beginTurn(st: CarState): void {
    const deadEnd = this.roads.nodes[st.to]!.deadEnd;
    const start = this.lanePoint(st.from, st.to, st.d, new Vector3());
    const end = this.lanePoint(st.to, st.nextTo, deadEnd ? 1.5 : INTERSECTION_RADIUS, new Vector3());
    const n = this.roads.nodes[st.to]!;
    let cx: number;
    let cz: number;
    if (deadEnd) {
      // loop around the turnaround circle
      cx = n.x + (n.x - this.roads.nodes[st.from]!.x > 0 ? 6 : -6);
      cz = n.z;
    } else {
      // corner point: where the two lanes would meet
      const a = this.roads.nodes[st.from]!;
      const c = this.roads.nodes[st.nextTo]!;
      const d1x = Math.sign(n.x - a.x);
      const d1z = Math.sign(n.z - a.z);
      const d2x = Math.sign(c.x - n.x);
      const d2z = Math.sign(c.z - n.z);
      const straight = d1x === d2x && d1z === d2z;
      if (straight) {
        cx = (start.x + end.x) / 2;
        cz = (start.z + end.z) / 2;
      } else {
        // lane lines: start lane runs along d1, end lane along d2
        cx = d1x !== 0 ? end.x : start.x;
        cz = d1z !== 0 ? end.z : start.z;
      }
    }
    st.p0x = start.x;
    st.p0z = start.z;
    st.p1x = cx;
    st.p1z = cz;
    st.p2x = end.x;
    st.p2z = end.z;
    st.tlen = Math.max(2, Math.hypot(cx - start.x, cz - start.z) + Math.hypot(end.x - cx, end.z - cz));
    st.tt = 0;
    st.turning = true;
  }

  /** Debug: how many live cars have their centre within r of (x, z). */
  carsNear(x: number, z: number, r: number): number {
    let n = 0;
    for (const c of this.cars) if (c.alive && Math.hypot(c.pos.x - x, c.pos.z - z) < r) n++;
    return n;
  }

  private updateSite(obj: CityObject, dt: number): void {
    const st = obj.mover as SiteState;
    const prevX = obj.pos.x;
    const prevZ = obj.pos.z;
    // keep a gap to the vehicle ahead on the loop
    let speed = st.speed * stageSpeed(obj);
    for (const other of this.site) {
      if (other === obj || !other.alive) continue;
      const o = other.mover as SiteState;
      const gap = wrapS(st.loop, o.s - st.s);
      if (gap > 0 && gap < 7) speed = Math.min(speed, Math.max(0, (gap - 5.5) * 2));
    }
    st.s = wrapS(st.loop, st.s + speed * dt);
    st.phase += dt;
    const pt = pointAt(st.loop, st.s);
    obj.pos.set(pt.x, 0, pt.z);
    obj.rotY = pt.yaw;
    // part animations: digger swings, dump bed tips near the dump spot, mixer drum spins
    if (!obj.tagX) obj.tagX = new Map();
    const look = obj.def.basicFrom ?? obj.archetype;
    if (look === 'digger') {
      const sw = Math.sin(st.phase * 1.2) * 0.5;
      obj.tagX.set('turret', new Matrix4().makeRotationY(sw * 0.4));
      obj.tagX.set('arm', pivotX(0, 2.6, 0.6, Math.sin(st.phase * 1.7) * 0.25).premultiply(new Matrix4().makeRotationY(sw * 0.4)));
      obj.tagX.set('bucket', pivotX(0, 2.6, 0.6, Math.sin(st.phase * 1.7) * 0.25).premultiply(new Matrix4().makeRotationY(sw * 0.4)));
    } else if (look === 'dump_truck') {
      const dumpAt = wrapS(st.loop, st.s) / st.loop.length;
      const tip = dumpAt > 0.45 && dumpAt < 0.55 ? Math.sin(((dumpAt - 0.45) / 0.1) * Math.PI) * 0.7 : 0;
      obj.tagX.set('bed', pivotX(0, 1.2, -2.2, -tip));
    } else if (look === 'mixer_truck') {
      obj.tagX.set('drum', spinAbout(0, 2.3, -0.7, 0, Math.sin(0.25), Math.cos(0.25), st.phase * 2));
    }
    this.commit(obj, prevX, prevZ, dt);
  }

  private commit(obj: CityObject, prevX: number, prevZ: number, dt: number): void {
    if (obj.body) {
      this.q.setFromAxisAngle(Y, obj.rotY);
      obj.body.setNextKinematicTranslation({ x: obj.pos.x, y: obj.pos.y, z: obj.pos.z });
      obj.body.setNextKinematicRotation({ x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w });
    }
    if (dt > 0) obj.velocity.set((obj.pos.x - prevX) / dt, 0, (obj.pos.z - prevZ) / dt);
    obj.matrixDirty = true;
  }

  private spawnReplacement(): boolean {
    if (!this.layout || this.carKinds.length === 0) return false;
    const ends = this.roads.nodes.filter((n) => n.deadEnd);
    const entries = ends.length ? ends : this.roads.nodes.filter((n) => n.edges.length > 0 && n.edges.length < 4);
    for (const n of entries.sort(() => Math.random() - 0.5)) {
      const edge = n.edges[0]!;
      const busy = this.cars.some((c) => c.alive && Math.hypot(c.pos.x - n.x, c.pos.z - n.z) < 9);
      if (busy) continue;
      const e = this.roads.edges[edge]!;
      const forward = e.a === n.id;
      const arch = this.carKinds[Math.floor(Math.random() * this.carKinds.length)]!;
      const placed: PlacedObject = { archetype: arch, x: n.x, y: 0, z: n.z, rotY: 0, seed: Math.floor(Math.random() * 1e6), opts: {}, mover: { kind: 'road', edge, t: 0.12, forward } };
      const obj = this.scene.spawn(placed);
      obj.respawned = true;
      this.initCar(obj, edge, 0.12, forward);
      this.cars = this.cars.filter((c) => c.alive || c === obj);
      return true;
    }
    return false;
  }

  /** Visual check: two live cars overlapping (used by tests and the debug panel). */
  overlaps(): number {
    let n = 0;
    const live = this.cars.filter((c) => c.alive);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (live[i]!.pos.distanceTo(live[j]!.pos) < 1.6) n++;
    return n;
  }

  get carCount(): number {
    return this.cars.filter((c) => c.alive).length;
  }
}

function pivotX(px: number, py: number, pz: number, angle: number): Matrix4 {
  return new Matrix4().makeTranslation(px, py, pz).multiply(new Matrix4().makeRotationX(angle)).multiply(new Matrix4().makeTranslation(-px, -py, -pz));
}

function spinAbout(px: number, py: number, pz: number, ax: number, ay: number, az: number, angle: number): Matrix4 {
  return new Matrix4()
    .makeTranslation(px, py, pz)
    .multiply(new Matrix4().makeRotationAxis(new Vector3(ax, ay, az).normalize(), angle))
    .multiply(new Matrix4().makeTranslation(-px, -py, -pz));
}

export { pivotX, spinAbout };
