// Catastrophes (§4.4): one at a time, bypass materials, power-gated. UFO, Stomper, Runaway Train, Meteors, Mixer Bot.
import { AdditiveBlending, ConeGeometry, Matrix4, Mesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three';
import type { CityLayout, Rect } from '../city/CityGenerator';
import type { CityObject } from '../city/CityObject';
import type { CityScene } from '../city/CityScene';
import { otherEnd, nearestOnRoads, type RoadGraph } from '../city/roadGraph';
import { nearestS, pointAt, wrapS, type TrackData, type TrackPoint } from '../city/trackGraph';
import { MIXER_ROBOT_POSE, MIXER_ROBOT_SCALE } from '../city/builders/actors';
import type { EventBus } from '../core/events';
import { clamp, composeLocal, dampAngle, easeInOutCubic, lerp, rand } from '../core/math';
import { sizeAtMost } from '../data/archetypes';
import { CATASTROPHES, DINO, METEOR, MIXER_BOT, RUNAWAY_TRAIN, UFO, type CatastropheId } from '../data/catastrophes';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { Actor } from '../render/Actor';
import type { Effects } from '../render/effects/Effects';
import type { BatchSet } from '../render/InstancedBatch';
import { PALETTE } from '../render/palette';
import type { DamageSystem } from './DamageSystem';

export interface Placement {
  ok: boolean;
  x: number;
  z: number;
  y: number;
  heading: number;
  /** track for the runaway train, edge for the mixer bot */
  track?: TrackData;
  s?: number;
  edge?: number;
}

interface Lifted {
  obj: CityObject;
  t: number;
  phase: 'up' | 'hold' | 'fall';
  ox: number;
  oz: number;
  y0: number;
  vy: number;
  spin: number;
}

interface Meteor {
  actor: Actor;
  t: number;
  fx: number;
  fz: number;
  tx: number;
  tz: number;
  active: boolean;
}

const RAINBOW = ['#E63946', '#FF8C1A', '#FFD23F', '#4ADE80', '#60A5FA', '#A78BFA'];
const Y_AXIS = new Vector3(0, 1, 0);

export class CatastropheSystem {
  activeId: CatastropheId | null = null;
  t = 0;
  readonly focus = new Vector3();
  private layout: CityLayout | null = null;
  private hitSet = new Set<number>();
  private cooldowns = new Map<number, number>();
  private v = new Vector3();
  private v2 = new Vector3();
  private tp: TrackPoint = { x: 0, z: 0, yaw: 0 };

  // UFO
  private ufo: Actor;
  private beam: Mesh;
  private lifted: Lifted[] = [];
  private grabT = 0;
  private ufoVel = new Vector3();
  // Dino
  private dino: Actor;
  private heading = 0;
  private stompT = 0;
  private stompSide = 0;
  private tailT = 0;
  private roarT = 0;
  // Runaway train
  private train: Actor[];
  private trainTrack: TrackData | null = null;
  private trainS = 0;
  private trainDir = 1;
  // Meteors
  private meteors: Meteor[] = [];
  private meteorSpawned = 0;
  private meteorCx = 0;
  private meteorCz = 0;
  // Mixer Bot
  private bot: Actor;
  private botMode: 'truck' | 'transform' | 'robot' | 'leave' = 'truck';
  private botEdge = -1;
  private botTo = -1;
  private botD = 0;
  private botTarget: CityObject | null = null;
  private punchT = 0;
  private truckPose: Matrix4[];
  private robotPose: Matrix4[];
  private morphed: Matrix4[];
  private qa = new Quaternion();
  private qb = new Quaternion();
  private pa = new Vector3();
  private pb = new Vector3();
  private sa = new Vector3();
  private sb = new Vector3();

  constructor(
    private readonly scene: CityScene,
    private readonly damage: DamageSystem,
    private readonly physics: PhysicsWorld,
    private readonly fx: Effects,
    private readonly bus: EventBus,
    batches: BatchSet,
    addToScene: (o: Object3D) => void,
  ) {
    this.ufo = new Actor(batches, 'ufo');
    this.beam = new Mesh(
      new ConeGeometry(UFO.beamRadius, 1, 20, 1, true),
      new MeshBasicMaterial({ color: '#FFF7B0', transparent: true, opacity: 0.32, depthWrite: false, blending: AdditiveBlending }),
    );
    this.beam.visible = false;
    addToScene(this.beam);
    this.dino = new Actor(batches, 'dino');
    this.train = [new Actor(batches, 'runaway_engine')];
    for (let i = 0; i < RUNAWAY_TRAIN.cars; i++) this.train.push(new Actor(batches, 'runaway_car', 7 + i, { paint: [RAINBOW[(i * 2) % 6]!] }));
    for (let i = 0; i < 8; i++) this.meteors.push({ actor: new Actor(batches, 'meteor'), t: 0, fx: 0, fz: 0, tx: 0, tz: 0, active: false });
    this.bot = new Actor(batches, 'mixer_bot');
    this.truckPose = this.bot.locals.map((m) => m.clone());
    this.robotPose = this.bot.parts.map((p, i) => {
      const pose = MIXER_ROBOT_POSE[i];
      const sc = MIXER_ROBOT_SCALE[i] ?? [1, 1, 1];
      if (!pose) return this.truckPose[i]!.clone();
      return composeLocal(new Matrix4(), pose.p, [p.s[0] * sc[0], p.s[1] * sc[1], p.s[2] * sc[2]], pose.r);
    });
    this.morphed = this.bot.parts.map(() => new Matrix4());
  }

  load(layout: CityLayout): void {
    this.clear();
    this.layout = layout;
  }

  get active(): boolean {
    return this.activeId !== null;
  }

  // ---------------------------------------------------------------- placement

  /** Where a drop at (x, z) would land, with snapping, and whether it is allowed. */
  place(id: CatastropheId, x: number, z: number, dragHeading: number | null, out: Placement): Placement {
    const L = this.layout;
    out.ok = !!L;
    out.x = x;
    out.z = z;
    out.y = 0;
    out.heading = 0;
    out.track = undefined;
    out.edge = undefined;
    if (!L) return out;
    const b = L.bounds;
    const inside = x > b.x0 - 4 && x < b.x1 + 4 && z > b.z0 - 4 && z < b.z1 + 4;
    const def = CATASTROPHES[id];
    if (def.placement === 'track') {
      let best: { t: TrackData; s: number; dist: number } | null = null;
      for (const t of L.tracks) {
        const n = nearestS(t, x, z);
        if (!best || n.dist < best.dist) best = { t, s: n.s, dist: n.dist };
      }
      if (!best || best.dist > def.snapM) {
        out.ok = false;
        return out;
      }
      pointAt(best.t, best.s, this.tp);
      out.x = this.tp.x;
      out.z = this.tp.z;
      out.y = best.t.y;
      out.heading = this.tp.yaw;
      out.track = best.t;
      out.s = best.s;
      return out;
    }
    if (def.placement === 'road') {
      const n = nearestOnRoads(L.roads, x, z);
      if (!n || n.dist > def.snapM) {
        out.ok = false;
        return out;
      }
      out.x = n.x;
      out.z = n.z;
      out.edge = n.edge;
      out.s = n.t;
      return out;
    }
    out.ok = inside;
    if (def.placement === 'ground-heading') {
      const cx = (b.x0 + b.x1) / 2;
      const cz = (b.z0 + b.z1) / 2;
      out.heading = dragHeading ?? Math.atan2(cx - x, cz - z);
    }
    return out;
  }

  start(id: CatastropheId, p: Placement): void {
    this.clear();
    this.activeId = id;
    this.t = 0;
    this.focus.set(p.x, 0, p.z);
    if (id === 'cat_ufo') this.startUfo(p);
    else if (id === 'cat_dino') this.startDino(p);
    else if (id === 'cat_train') this.startTrain(p);
    else if (id === 'cat_meteor') this.startMeteors(p);
    else this.startBot(p);
    this.bus.emit('catastropheStarted', { id, at: { x: p.x, y: 0, z: p.z } });
  }

  /** `cursor` is the ground point under the mouse (the UFO follows it). */
  update(dt: number, cursor: Vector3 | null): void {
    for (const [id, t] of this.cooldowns) {
      if (t <= dt) this.cooldowns.delete(id);
      else this.cooldowns.set(id, t - dt);
    }
    if (!this.activeId) return;
    this.t += dt;
    const id = this.activeId;
    const done =
      id === 'cat_ufo' ? this.updateUfo(dt, cursor)
      : id === 'cat_dino' ? this.updateDino(dt)
      : id === 'cat_train' ? this.updateTrain(dt)
      : id === 'cat_meteor' ? this.updateMeteors(dt)
      : this.updateBot(dt);
    if (done) this.finish();
  }

  private finish(): void {
    const id = this.activeId;
    this.clear();
    if (id) this.bus.emit('catastropheEnded', { id });
  }

  /** Stop and hide everything (level end, restart). */
  clear(): void {
    for (const l of this.lifted) this.dropNow(l);
    this.lifted = [];
    this.ufo.hide();
    this.beam.visible = false;
    this.dino.hide();
    for (const a of this.train) a.hide();
    for (const m of this.meteors) {
      m.active = false;
      m.actor.hide();
    }
    this.bot.hide();
    this.bot.overrides = null;
    this.activeId = null;
    this.cooldowns.clear();
  }

  // ---------------------------------------------------------------- shared

  /** Area damage from a catastrophe (bypasses materials; power gated). */
  private area(x: number, y: number, z: number, r: number, power: number, dmg: number, push = 1.4, cooldown = 0): number {
    this.hitSet.clear();
    this.physics.objectsInSphere(x, y, z, r, this.hitSet);
    let n = 0;
    for (const oid of this.hitSet) {
      if (cooldown > 0) {
        if (this.cooldowns.has(oid)) continue;
        this.cooldowns.set(oid, cooldown);
      }
      const obj = this.scene.objects[oid];
      if (!obj || !obj.targetable) continue;
      this.damage.hit(oid, { kind: 'catastrophe', power, damage: dmg }, obj.center(this.v), { catastrophe: true, push });
      n++;
    }
    return n;
  }

  private inBounds(x: number, z: number, margin: number): boolean {
    const b = this.layout?.bounds;
    if (!b) return true;
    return x > b.x0 + margin && x < b.x1 - margin && z > b.z0 + margin && z < b.z1 - margin;
  }

  private center(): { x: number; z: number } {
    const b = this.layout!.bounds;
    return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
  }

  // ---------------------------------------------------------------- UFO Grabber

  private startUfo(p: Placement): void {
    this.ufo.show();
    this.ufo.pos.set(p.x, UFO.height + 25, p.z);
    this.ufoVel.set(0, 0, 0);
    this.grabT = 0.6;
    this.bus.emit('sound', { name: 'ufoWoo' });
  }

  private canLift(o: CityObject): boolean {
    return o.targetable && o.material !== 'protected' && o.material !== 'scenery' && sizeAtMost(o.size, 'large') && o.minPower <= CATASTROPHES.cat_ufo.power;
  }

  private updateUfo(dt: number, cursor: Vector3 | null): boolean {
    const u = this.ufo;
    const dur = CATASTROPHES.cat_ufo.durationS;
    const leaving = this.t > dur - 1.5;
    // descend in, then follow the cursor slowly; fly away at the end
    const targetY = leaving ? UFO.height + 40 : UFO.height;
    u.pos.y = lerp(u.pos.y, targetY, Math.min(1, dt * (leaving ? 1.5 : 2)));
    if (cursor && !leaving && this.inBounds(cursor.x, cursor.z, -6)) {
      const dx = cursor.x - u.pos.x;
      const dz = cursor.z - u.pos.z;
      const d = Math.hypot(dx, dz);
      const sp = Math.min(UFO.followSpeed, d * 1.5);
      if (d > 0.05) {
        this.ufoVel.set((dx / d) * sp, 0, (dz / d) * sp);
        u.pos.x += this.ufoVel.x * dt;
        u.pos.z += this.ufoVel.z * dt;
      }
    }
    u.rotY += dt * 1.6;
    u.tilt.setFromAxisAngle(this.v.set(this.ufoVel.z, 0, -this.ufoVel.x).normalize(), Math.min(0.2, this.ufoVel.length() * 0.02));
    this.ufoVel.multiplyScalar(0.9);
    const rim = this.ufo.tagX.get('rim') ?? new Matrix4();
    rim.makeRotationY(this.t * 3);
    this.ufo.tagX.set('rim', rim);
    u.sync();
    this.focus.set(u.pos.x, 0, u.pos.z);

    // tractor beam
    const beamOn = !leaving && u.pos.y < UFO.height + 6;
    this.beam.visible = beamOn;
    if (beamOn) {
      const h = u.pos.y - 1.5;
      this.beam.scale.set(1 + Math.sin(this.t * 8) * 0.04, h, 1 + Math.sin(this.t * 8) * 0.04);
      this.beam.position.set(u.pos.x, h / 2, u.pos.z);
      if (Math.random() < dt * 20) this.fx.sparkle(u.pos.x + rand(-4, 4), rand(0, 6), u.pos.z + rand(-4, 4), 1, '#FFF7B0', 0.5, 0.4);
      this.grabT -= dt;
      if (this.grabT <= 0 && this.lifted.length < UFO.maxHeld) {
        this.grabT = 0.35;
        let best: CityObject | null = null;
        let bestD: number = UFO.beamRadius;
        for (const o of this.scene.objects) {
          if (!this.canLift(o)) continue;
          const d = Math.hypot(o.pos.x - u.pos.x, o.pos.z - u.pos.z);
          if (d < bestD) {
            bestD = d;
            best = o;
          }
        }
        if (best) this.lift(best);
      }
    }
    // lifted objects
    for (let i = this.lifted.length - 1; i >= 0; i--) {
      const l = this.lifted[i]!;
      const o = l.obj;
      l.t += dt;
      if (l.phase === 'up') {
        const k = Math.min(1, l.t / UFO.liftS);
        const e = easeInOutCubic(k);
        o.pos.set(lerp(o.pos.x, u.pos.x + l.ox, dt * 3), lerp(l.y0, UFO.holdHeight - o.height * 0.5, e), lerp(o.pos.z, u.pos.z + l.oz, dt * 3));
        if (k >= 1) {
          l.phase = 'hold';
          l.t = 0;
        }
      } else if (l.phase === 'hold') {
        const a = this.t * 1.5 + i;
        o.pos.set(u.pos.x + l.ox * Math.cos(a) - l.oz * Math.sin(a), UFO.holdHeight - o.height * 0.5 + Math.sin(this.t * 3 + i) * 0.4, u.pos.z + l.ox * Math.sin(a) + l.oz * Math.cos(a));
        if (l.t >= UFO.holdS || leaving) {
          l.phase = 'fall';
          l.vy = 0;
        }
      } else {
        l.vy -= 9.81 * 1.6 * dt;
        o.pos.y += l.vy * dt;
        if (o.pos.y <= 0) {
          o.pos.y = 0;
          this.land(l);
          this.lifted.splice(i, 1);
          continue;
        }
      }
      l.spin += dt * (l.phase === 'fall' ? 4 : 1.5);
      o.tilt.setFromAxisAngle(this.v.set(0.3, 1, 0.2).normalize(), l.spin);
      this.scene.wake(o);
    }
    return this.t >= dur && this.lifted.length === 0;
  }

  private lift(o: CityObject): void {
    o.lifted = true;
    this.scene.removeBody(o);
    o.velocity.set(0, 0, 0);
    const a = Math.random() * Math.PI * 2;
    const r = rand(0.5, 3);
    this.lifted.push({ obj: o, t: 0, phase: 'up', ox: Math.cos(a) * r, oz: Math.sin(a) * r, y0: o.pos.y, vy: 0, spin: 0 });
    this.fx.sparkle(o.pos.x, 1, o.pos.z, 10, '#FFF7B0', 1.5, 0.6);
    this.bus.emit('sound', { name: 'tractor' });
    this.scene.wake(o);
  }

  private land(l: Lifted): void {
    const o = l.obj;
    o.lifted = false;
    o.tilt.identity();
    const at = this.v.set(o.pos.x, 0.5, o.pos.z);
    this.damage.hit(o.id, { kind: 'catastrophe', power: CATASTROPHES.cat_ufo.power, damage: UFO.fallDamage }, at, { catastrophe: true, push: 1.6 });
    this.area(o.pos.x, 1, o.pos.z, UFO.landSplashRadius, CATASTROPHES.cat_ufo.power, UFO.landSplash, 1.2, 0.5);
    this.fx.ring(o.pos.x, 0.15, o.pos.z, 0.5, 4, 0.4, '#FFFFFF');
    this.bus.emit('stomp', { at: { x: o.pos.x, y: 0, z: o.pos.z }, big: false });
  }

  private dropNow(l: Lifted): void {
    if (!l.obj.alive) return;
    l.obj.pos.y = 0;
    this.land(l);
  }

  // ---------------------------------------------------------------- Stomper (wind-up dino)

  private startDino(p: Placement): void {
    this.dino.show();
    this.dino.pos.set(p.x, 14, p.z);
    this.heading = p.heading;
    this.dino.rotY = p.heading;
    this.stompT = 0.9;
    this.tailT = 1.4;
    this.roarT = 0.6;
  }

  private updateDino(dt: number): boolean {
    const d = this.dino;
    const dur = CATASTROPHES.cat_dino.durationS;
    // drop in from above with a bounce
    if (d.pos.y > 0) {
      d.pos.y = Math.max(0, d.pos.y - dt * 30);
      if (d.pos.y === 0) {
        this.area(d.pos.x, 1, d.pos.z, DINO.stompRadius, CATASTROPHES.cat_dino.power, DINO.stompDamage, 1.4);
        this.bus.emit('stomp', { at: { x: d.pos.x, y: 0, z: d.pos.z }, big: true });
        this.fx.ring(d.pos.x, 0.15, d.pos.z, 1, DINO.stompRadius + 1, 0.5, '#FFFFFF');
      }
      d.sync();
      return false;
    }
    const leaving = this.t > dur;
    if (leaving) {
      // shrink away in a puff of confetti
      d.scale = Math.max(0.01, d.scale - dt * 2.5);
      if (d.scale <= 0.02) {
        this.fx.confettiBurst(d.pos.x, 3, d.pos.z, 40, 1.2);
        this.fx.puff(d.pos.x, 2, d.pos.z, 2, 8);
        d.scale = 1;
        return true;
      }
      d.sync();
      return false;
    }
    // walk, steering back toward the centre near the edge
    const nx = d.pos.x + Math.sin(this.heading) * 6;
    const nz = d.pos.z + Math.cos(this.heading) * 6;
    if (!this.inBounds(nx, nz, 4)) {
      const c = this.center();
      this.heading = dampAngle(this.heading, Math.atan2(c.x - d.pos.x, c.z - d.pos.z), DINO.turnRate, dt);
    }
    d.pos.x += Math.sin(this.heading) * DINO.walkSpeed * dt;
    d.pos.z += Math.cos(this.heading) * DINO.walkSpeed * dt;
    d.rotY = this.heading;
    this.focus.set(d.pos.x, 0, d.pos.z);
    // animation: legs, tail, wind-up key, head bob
    const ph = (this.t / DINO.stompEveryS) * Math.PI;
    this.setPivot(d, 'legL', 0, 3.4, 0, 'x', Math.sin(ph) * 0.45);
    this.setPivot(d, 'legR', 0, 3.4, 0, 'x', -Math.sin(ph) * 0.45);
    this.setPivot(d, 'tail', 0, 4.6, -2, 'y', Math.sin(this.t * 3) * 0.35);
    this.setPivot(d, 'key', 0, 6.4, -1.6, 'z', this.t * 4);
    this.setPivot(d, 'head', 0, 6, 2.2, 'x', Math.sin(ph * 2) * 0.06 - (this.roarT > 5.4 ? 0.35 : 0));
    d.pos.y = Math.abs(Math.sin(ph)) * 0.25;
    d.sync();
    // stomp
    this.stompT -= dt;
    if (this.stompT <= 0) {
      this.stompT += DINO.stompEveryS;
      this.stompSide = 1 - this.stompSide;
      const side = this.stompSide ? 1.1 : -1.1;
      const fx = d.pos.x + Math.sin(this.heading) * 1.5 + Math.cos(this.heading) * side;
      const fz = d.pos.z + Math.cos(this.heading) * 1.5 - Math.sin(this.heading) * side;
      this.area(fx, 1, fz, DINO.stompRadius, CATASTROPHES.cat_dino.power, DINO.stompDamage, 1.3);
      this.fx.ring(fx, 0.15, fz, 0.6, DINO.stompRadius, 0.45, '#FFFFFF');
      this.fx.puff(fx, 0.3, fz, 1, 4);
      this.bus.emit('stomp', { at: { x: fx, y: 0, z: fz }, big: false });
    }
    // tail swipe behind
    this.tailT -= dt;
    if (this.tailT <= 0) {
      this.tailT += DINO.stompEveryS * 2;
      const bx = d.pos.x - Math.sin(this.heading) * 6;
      const bz = d.pos.z - Math.cos(this.heading) * 6;
      this.area(bx, 1.5, bz, DINO.tailRadius, CATASTROPHES.cat_dino.power, DINO.tailDamage, 1.2);
    }
    // roar: music notes puff out
    this.roarT -= dt;
    if (this.roarT <= 0) {
      this.roarT = 6;
      this.bus.emit('sound', { name: 'roar' });
      const hx = d.pos.x + Math.sin(this.heading) * 5;
      const hz = d.pos.z + Math.cos(this.heading) * 5;
      for (let i = 0; i < 6; i++) this.fx.sparkle(hx, 7, hz, 2, RAINBOW[i]!, 1.2, 0.7);
    }
    return false;
  }

  private setPivot(a: Actor, tag: string, px: number, py: number, pz: number, axis: 'x' | 'y' | 'z', angle: number): void {
    let m = a.tagX.get(tag);
    if (!m) {
      m = new Matrix4();
      a.tagX.set(tag, m);
    }
    const r = axis === 'x' ? this.mRot.makeRotationX(angle) : axis === 'y' ? this.mRot.makeRotationY(angle) : this.mRot.makeRotationZ(angle);
    m.makeTranslation(px, py, pz).multiply(r).multiply(this.mT.makeTranslation(-px, -py, -pz));
  }
  private mRot = new Matrix4();
  private mT = new Matrix4();

  // ---------------------------------------------------------------- Runaway Train

  private startTrain(p: Placement): void {
    this.trainTrack = p.track ?? null;
    this.trainS = p.s ?? 0;
    this.trainDir = 1;
    for (const a of this.train) {
      a.show();
      a.scale = RUNAWAY_TRAIN.scale;
    }
    this.bus.emit('trainHorn', { at: { x: p.x, y: 0, z: p.z } });
    this.placeTrain(0);
  }

  private placeTrain(dt: number): void {
    const t = this.trainTrack;
    if (!t) return;
    const spacing = 5.2 * RUNAWAY_TRAIN.scale;
    for (let i = 0; i < this.train.length; i++) {
      const a = this.train[i]!;
      const s = wrapS(t, this.trainS - i * spacing * this.trainDir);
      pointAt(t, s, this.tp);
      a.pos.set(this.tp.x, t.y + (t.elevated ? 0.6 : 0) + Math.abs(Math.sin(this.t * 14 + i)) * 0.08, this.tp.z);
      a.rotY = this.tp.yaw + (this.trainDir < 0 ? Math.PI : 0);
      a.sync();
      if (dt > 0) {
        const fwd = this.v2.set(Math.sin(a.rotY), 0, Math.cos(a.rotY));
        this.trainHits(a.pos, fwd);
      }
    }
  }

  private trainHits(at: Vector3, fwd: Vector3): void {
    this.hitSet.clear();
    this.physics.objectsInSphere(at.x, at.y + 1.5, at.z, RUNAWAY_TRAIN.hitHalfWidth + 1.5, this.hitSet);
    for (const oid of this.hitSet) {
      if (this.cooldowns.has(oid)) continue;
      const obj = this.scene.objects[oid];
      if (!obj || !obj.targetable) continue;
      this.cooldowns.set(oid, 0.4);
      // launch sideways, away from the rails
      const side = (obj.pos.x - at.x) * fwd.z - (obj.pos.z - at.z) * fwd.x >= 0 ? 1 : -1;
      const launch = new Vector3(fwd.z * side * 6 + fwd.x * 4, 5, -fwd.x * side * 6 + fwd.z * 4);
      this.damage.hit(oid, { kind: 'catastrophe', power: CATASTROPHES.cat_train.power, damage: RUNAWAY_TRAIN.hitDamage }, obj.center(this.v), {
        catastrophe: true,
        push: 1.6,
        launch,
      });
    }
  }

  private updateTrain(dt: number): boolean {
    const dur = CATASTROPHES.cat_train.durationS;
    this.trainS += RUNAWAY_TRAIN.speed * dt * this.trainDir;
    this.placeTrain(dt);
    const e = this.train[0]!;
    this.focus.set(e.pos.x, 0, e.pos.z);
    // rainbow smoke
    if (Math.random() < dt * 14) {
      const c = RAINBOW[Math.floor(this.t * 6) % 6]!;
      this.fx.puff(e.pos.x, e.pos.y + 7, e.pos.z, 1.2, 2, c);
    }
    if (Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) this.bus.emit('sound', { name: 'chug' });
    if (this.t >= dur) {
      for (const a of this.train) this.fx.confettiBurst(a.pos.x, a.pos.y + 3, a.pos.z, 20, 1);
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- Meteor Shower

  private startMeteors(p: Placement): void {
    this.meteorCx = p.x;
    this.meteorCz = p.z;
    this.meteorSpawned = 0;
  }

  private updateMeteors(dt: number): boolean {
    const dur = CATASTROPHES.cat_meteor.durationS;
    const want = Math.min(METEOR.count, Math.floor((this.t / (dur - METEOR.fallS)) * METEOR.count) + 1);
    while (this.meteorSpawned < want) {
      const m = this.meteors.find((q) => !q.active);
      if (!m) break;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * METEOR.areaRadius;
      m.tx = this.meteorCx + Math.cos(a) * r;
      m.tz = this.meteorCz + Math.sin(a) * r;
      m.fx = m.tx - 30;
      m.fz = m.tz - 18;
      m.t = 0;
      m.active = true;
      m.actor.show();
      this.meteorSpawned++;
      this.bus.emit('sound', { name: 'whistle' });
    }
    let any = false;
    for (const m of this.meteors) {
      if (!m.active) continue;
      any = true;
      m.t += dt;
      const k = Math.min(1, m.t / METEOR.fallS);
      const a = m.actor;
      a.pos.set(lerp(m.fx, m.tx, k), lerp(60, 0.8, k), lerp(m.fz, m.tz, k));
      a.tilt.setFromAxisAngle(Y_AXIS, m.t * 5);
      a.sync();
      // rainbow streak tail
      this.fx.sparkle(a.pos.x, a.pos.y + 0.5, a.pos.z, 1, RAINBOW[Math.floor(m.t * 20) % 6]!, 0.4, 0.8);
      if (k >= 1) {
        m.active = false;
        a.hide();
        this.area(m.tx, 1, m.tz, METEOR.radius, CATASTROPHES.cat_meteor.power, METEOR.damage, 1.5);
        this.fx.crater(m.tx, m.tz, METEOR.radius * 0.8, METEOR.craterS);
        this.fx.ring(m.tx, 0.2, m.tz, 0.5, METEOR.radius + 1.5, 0.4, '#FFD23F');
        this.fx.puff(m.tx, 0.6, m.tz, 1.3, 6, PALETTE.puff[0]);
        this.fx.sparkle(m.tx, 1, m.tz, 8, '#FFD23F', 1.2, 0.7);
        this.bus.emit('rocketBoom', { at: { x: m.tx, y: 0, z: m.tz }, tier: 2 });
        this.bus.emit('shake', { strength: 0.12 });
      }
    }
    return this.t >= dur && !any;
  }

  // ---------------------------------------------------------------- Mixer Bot

  private startBot(p: Placement): void {
    const L = this.layout!;
    this.bot.show();
    this.bot.overrides = null;
    this.bot.scale = 1.6;
    this.botMode = 'truck';
    this.botEdge = p.edge ?? 0;
    const e = L.roads.edges[this.botEdge]!;
    const a = L.roads.nodes[e.a]!;
    const b = L.roads.nodes[e.b]!;
    // head toward the farther end so it has room to drive
    const toB = Math.hypot(b.x - p.x, b.z - p.z) >= Math.hypot(a.x - p.x, a.z - p.z);
    this.botTo = toB ? e.b : e.a;
    const from = toB ? a : b;
    this.botD = Math.hypot(p.x - from.x, p.z - from.z);
    this.bot.pos.set(p.x, 0, p.z);
    this.botTarget = null;
    this.punchT = 0;
    this.bus.emit('sound', { name: 'carBeep' });
  }

  private updateBot(dt: number): boolean {
    const L = this.layout!;
    const bot = this.bot;
    const dur = CATASTROPHES.cat_robot.durationS;
    this.focus.set(bot.pos.x, 0, bot.pos.z);
    if (this.botMode === 'truck') {
      this.driveRoads(L.roads, dt);
      const spin = bot.tagX.get('drum') ?? new Matrix4();
      this.setSpin(spin, 0, 2.6, -0.8, this.t * 3);
      bot.tagX.set('drum', spin);
      bot.sync();
      const fx = bot.pos.x + Math.sin(bot.rotY) * 4;
      const fz = bot.pos.z + Math.cos(bot.rotY) * 4;
      this.area(fx, 1, fz, MIXER_BOT.ramRadius, CATASTROPHES.cat_robot.power, MIXER_BOT.ramDamage, 1.6, 0.5);
      if (this.t >= MIXER_BOT.truckS) {
        this.botMode = 'transform';
        this.bus.emit('sound', { name: 'transform' });
        bot.overrides = this.morphed;
      }
      return false;
    }
    if (this.botMode === 'transform') {
      const k = clamp((this.t - MIXER_BOT.truckS) / MIXER_BOT.transformS, 0, 1);
      // panels flip in a staggered order; the drum spins fast
      for (let i = 0; i < this.bot.parts.length; i++) {
        const local = clamp((k - i * 0.03) / 0.55, 0, 1);
        this.blend(i, easeInOutCubic(local));
      }
      const spin = bot.tagX.get('drum')!;
      this.setSpin(spin, 0, 2.6, -0.8, this.t * 14 * (1 - k));
      if (k > 0.4) spin.identity();
      bot.pos.y = Math.sin(k * Math.PI) * 1.5;
      if (Math.random() < dt * 12) this.fx.sparkle(bot.pos.x + rand(-2, 2), rand(2, 10), bot.pos.z + rand(-2, 2), 2, '#2EC4B6', 1, 0.6);
      bot.sync();
      if (k >= 1) {
        this.botMode = 'robot';
        bot.pos.y = 0;
        this.stompT = MIXER_BOT.stompEveryS;
        this.bus.emit('stomp', { at: { x: bot.pos.x, y: 0, z: bot.pos.z }, big: true });
        this.fx.ring(bot.pos.x, 0.2, bot.pos.z, 1, MIXER_BOT.stompRadius + 2, 0.5, '#FFFFFF');
      }
      return false;
    }
    if (this.botMode === 'robot') {
      if (!this.botTarget || !this.botTarget.targetable) this.botTarget = this.pickTallest();
      const tg = this.botTarget;
      let walking = false;
      if (tg) {
        const dx = tg.pos.x - bot.pos.x;
        const dz = tg.pos.z - bot.pos.z;
        const d = Math.hypot(dx, dz);
        bot.rotY = dampAngle(bot.rotY, Math.atan2(dx, dz), 3, dt);
        if (d > MIXER_BOT.reach + tg.radius) {
          walking = true;
          bot.pos.x += (dx / d) * MIXER_BOT.walkSpeed * dt;
          bot.pos.z += (dz / d) * MIXER_BOT.walkSpeed * dt;
        } else if (this.punchT <= 0) {
          this.punchT = 0.9;
        }
      }
      // punch: arm thrusts forward, then a single big hit
      if (this.punchT > 0) {
        const before = this.punchT;
        this.punchT -= dt;
        if (before > 0.45 && this.punchT <= 0.45 && tg && tg.targetable) {
          this.damage.hit(tg.id, { kind: 'catastrophe', power: CATASTROPHES.cat_robot.power, damage: MIXER_BOT.punchDamage }, tg.center(this.v), { catastrophe: true, push: 2 });
          this.fx.ring(tg.pos.x, tg.height * 0.5, tg.pos.z, 1, 6, 0.4, '#FFD23F');
          this.bus.emit('shake', { strength: 0.35 });
          this.bus.emit('rocketBoom', { at: { x: tg.pos.x, y: tg.height * 0.5, z: tg.pos.z }, tier: 3 });
          this.botTarget = null;
        }
      }
      // walk cycle on legs/feet, punch on the right arm
      for (let i = 0; i < this.bot.parts.length; i++) this.blend(i, 1);
      const ph = this.t * 5;
      const swing = walking ? Math.sin(ph) * 0.9 : 0;
      this.offsetPart(9, 0, Math.max(0, swing) * 0.6, swing);
      this.offsetPart(11, 0, Math.max(0, swing) * 0.3, swing * 0.5);
      this.offsetPart(10, 0, Math.max(0, -swing) * 0.6, -swing);
      this.offsetPart(12, 0, Math.max(0, -swing) * 0.3, -swing * 0.5);
      const punch = this.punchT > 0 ? Math.sin(clamp((0.9 - this.punchT) / 0.9, 0, 1) * Math.PI) * 3 : 0;
      this.offsetPart(5, 0, punch * 0.3, punch);
      this.offsetPart(7, 0, punch * 0.3, punch);
      bot.pos.y = walking ? Math.abs(Math.sin(ph)) * 0.3 : 0;
      bot.sync();
      this.stompT -= dt;
      if (walking && this.stompT <= 0) {
        this.stompT += MIXER_BOT.stompEveryS;
        this.area(bot.pos.x, 1, bot.pos.z, MIXER_BOT.stompRadius, CATASTROPHES.cat_robot.power, MIXER_BOT.stompDamage, 1.5);
        this.fx.ring(bot.pos.x, 0.2, bot.pos.z, 1, MIXER_BOT.stompRadius, 0.45, '#FFFFFF');
        this.bus.emit('stomp', { at: { x: bot.pos.x, y: 0, z: bot.pos.z }, big: true });
      }
      if (this.t >= dur) {
        this.botMode = 'leave';
        this.t = dur;
      }
      return false;
    }
    // leave: hop up and pop away in confetti
    bot.pos.y += dt * 30;
    bot.scale = Math.max(0.05, bot.scale - dt * 1.5);
    bot.sync();
    if (bot.scale <= 0.06) {
      this.fx.confettiBurst(bot.pos.x, 10, bot.pos.z, 60, 1.5);
      bot.scale = 1.6;
      return true;
    }
    return false;
  }

  private setSpin(m: Matrix4, px: number, py: number, pz: number, angle: number): void {
    const ax = this.v.set(0, Math.sin(0.25), Math.cos(0.25)).normalize();
    m.makeTranslation(px, py, pz).multiply(this.mRot.makeRotationAxis(ax, angle)).multiply(this.mT.makeTranslation(-px, -py, -pz));
  }

  private blend(i: number, k: number): void {
    const out = this.morphed[i]!;
    this.truckPose[i]!.decompose(this.pa, this.qa, this.sa);
    this.robotPose[i]!.decompose(this.pb, this.qb, this.sb);
    this.pa.lerp(this.pb, k);
    this.qa.slerp(this.qb, k);
    this.sa.lerp(this.sb, k);
    out.compose(this.pa, this.qa, this.sa);
  }

  private offsetPart(i: number, x: number, y: number, z: number): void {
    const m = this.morphed[i];
    if (!m) return;
    m.elements[12]! += x;
    m.elements[13]! += y;
    m.elements[14]! += z;
  }

  private driveRoads(g: RoadGraph, dt: number): void {
    const e = g.edges[this.botEdge];
    if (!e) return;
    const to = g.nodes[this.botTo]!;
    const fromId = otherEnd(g, this.botEdge, this.botTo);
    const from = g.nodes[fromId]!;
    this.botD += MIXER_BOT.truckSpeed * dt;
    if (this.botD >= e.length) {
      // pick a new edge at the node (not the one we came from, unless it's a dead end)
      const options = to.edges.filter((id) => id !== this.botEdge);
      const next = options.length ? options[Math.floor(Math.random() * options.length)]! : this.botEdge;
      this.botD -= e.length;
      this.botEdge = next;
      this.botTo = otherEnd(g, next, to.id);
      return this.driveRoads(g, 0);
    }
    const k = this.botD / e.length;
    const tx = lerp(from.x, to.x, k);
    const tz = lerp(from.z, to.z, k);
    this.bot.pos.set(tx, 0, tz);
    this.bot.rotY = dampAngle(this.bot.rotY, Math.atan2(to.x - from.x, to.z - from.z), 10, Math.max(dt, 0.016));
  }

  private pickTallest(): CityObject | null {
    let best: CityObject | null = null;
    const bot = this.bot.pos;
    for (const o of this.scene.objects) {
      if (!o.targetable || o.moving || o.material === 'protected' || o.material === 'scenery') continue;
      if (o.minPower > CATASTROPHES.cat_robot.power) continue;
      const d = Math.hypot(o.pos.x - bot.x, o.pos.z - bot.z);
      const score = o.height - d * 0.15;
      if (!best || score > best.height - Math.hypot(best.pos.x - bot.x, best.pos.z - bot.z) * 0.15) best = o;
    }
    return best;
  }

  /** for the debug panel */
  get bounds(): Rect | null {
    return this.layout?.bounds ?? null;
  }
}
