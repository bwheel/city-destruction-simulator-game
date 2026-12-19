// Glue: logic/damage → CityObject state → break styles → debris and events (§5.3).
import type RAPIER from '@dimforge/rapier3d-compat';
import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { PartInst } from '../city/CityObject';
import type { CityObject } from '../city/CityObject';
import type { CityScene } from '../city/CityScene';
import type { EventBus } from '../core/events';
import { rand } from '../core/math';
import { FAMILY_BEATS, familyBeating, type Family } from '../data/materials';
import {
  DEBRIS_CRUSH_COOLDOWN_S,
  DEBRIS_CRUSH_MAX,
  MISMATCH_VOICE_REPEAT,
  STAGE_DARKEN,
  STAGE_DIZZY_EVERY_S,
  STAGE_IDLE_WOBBLE_EVERY_S,
  STAGE_LEAN_DEG,
  STAGE_SMOKE_PUFF_EVERY_S,
  TOPPLE_MAX_S,
} from '../data/tuning';
import { applyDamage, type DamageSource } from '../logic/damage';
import type { LevelRuntime } from '../game/LevelRuntime';
import type { DebrisSystem } from '../physics/DebrisSystem';
import { eulerToQuat, G, groups, type PhysicsWorld } from '../physics/PhysicsWorld';
import type { Effects } from '../render/effects/Effects';
import { PALETTE } from '../render/palette';

export interface HitOpts {
  family?: Family;
  catastrophe?: boolean;
  /** debris launch strength multiplier */
  push?: number;
  /** extra sideways launch direction (runaway train) */
  launch?: Vector3;
  quiet?: boolean;
  /** splash/pierce neighbours: no boing/padlock/shield feedback */
  secondary?: boolean;
}

interface HitRequest {
  id: number;
  source: DamageSource;
  at: Vector3;
  opts: HitOpts;
}

interface Topple {
  obj: CityObject;
  body: RAPIER.RigidBody;
  t: number;
  family?: Family;
  catastrophe: boolean;
}

interface Crumple {
  obj: CityObject;
  t: number;
  at: Vector3;
  opts: HitOpts;
}

const UP = new Vector3(0, 1, 0);
const DEG = Math.PI / 180;

export class DamageSystem {
  private queue: HitRequest[] = [];
  private topples: Topple[] = [];
  private crumples: Crumple[] = [];
  /** standing objects at stage ≥ 2: smoke puffs, dizzy stars and the idle wobble */
  private staged: CityObject[] = [];
  private time = 0;
  private m = new Matrix4();
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();
  private v = new Vector3();
  private c = new Color();
  level: LevelRuntime | null = null;
  /** scoring is suspended during rescue/menus */
  scoring = true;

  constructor(
    private readonly scene: CityScene,
    private readonly debris: DebrisSystem,
    private readonly fx: Effects,
    private readonly physics: PhysicsWorld,
    private readonly bus: EventBus,
  ) {}

  hit(id: number, source: DamageSource, at: Vector3, opts: HitOpts = {}): void {
    this.queue.push({ id, source, at: at.clone(), opts });
  }

  /** Process queued hits (after the physics step). */
  flush(): void {
    const q = this.queue;
    this.queue = [];
    for (const h of q) this.process(h);
  }

  private process(h: HitRequest): void {
    const obj = this.scene.objects[h.id];
    if (!obj || !obj.targetable) return;
    const r = applyDamage(h.source, obj);
    const fam = h.opts.family;
    const at = h.at;
    if (h.opts.secondary && (r.outcome === 'mismatch' || r.outcome === 'locked' || r.outcome === 'protected')) return;
    switch (r.outcome) {
      case 'protected':
        obj.shimmer = 1;
        obj.colorDirty = true;
        this.scene.wake(obj);
        this.fx.sparkle(at.x, at.y, at.z, 8, PALETTE.shieldGold, 0.8);
        if (!h.opts.quiet) this.bus.emit('protectedHit', { at });
        return;
      case 'immune':
      case 'ignored':
        return;
      case 'mismatch': {
        this.wobble(obj, 0.28);
        this.fx.puff(at.x, at.y, at.z, 0.5, 3);
        const correct = familyBeating(obj.material) ?? 'laser';
        const lvl = this.level;
        let repeat = 1;
        if (lvl) {
          if (lvl.mismatchStreak.objectMaterial === obj.material) lvl.mismatchStreak.count++;
          else lvl.mismatchStreak = { objectMaterial: obj.material, count: 1 };
          repeat = lvl.mismatchStreak.count;
          if (repeat >= MISMATCH_VOICE_REPEAT) lvl.mismatchStreak.count = 0;
        }
        this.bus.emit('mismatch', { id: obj.id, at, correct, repeat });
        this.bus.emit('objectHit', { id: obj.id, outcome: 'mismatch', at, material: obj.material, family: fam, byCatastrophe: false });
        return;
      }
      case 'locked':
        this.wobble(obj, 0.06);
        if (!h.opts.quiet) this.bus.emit('locked', { id: obj.id, at });
        return;
      case 'damaged':
      case 'broken':
        break;
    }
    if (this.level && !h.opts.quiet) this.level.lastSuccessAt = this.level.elapsed;
    if (this.level && h.source.kind === 'weapon') this.level.mismatchStreak.count = 0;
    // toasty heat ray on wood (cartoon only, never flames)
    if (fam === 'laser' && obj.material === 'wood') {
      obj.glow = 1;
      obj.toasted = Math.min(1, obj.toasted + 0.2);
      obj.colorDirty = true;
      this.fx.toastSparks(at.x, at.y, at.z);
    } else if (fam === 'rail' && obj.material === 'glass') {
      this.fx.sparkle(at.x, at.y, at.z, 4, '#BDEBFF', 0.4, 0.4);
    }
    if (r.outcome === 'damaged') {
      this.wobble(obj, h.source.kind === 'debris' ? 0.05 : 0.14);
      if (!h.opts.quiet) this.fx.puff(at.x, at.y, at.z, 0.45, 3);
      if (r.stageTo > r.stageFrom) this.applyStage(obj, r.stageFrom, r.stageTo, at);
      this.bus.emit('objectHit', { id: obj.id, outcome: 'damaged', at, material: obj.material, family: fam, byCatastrophe: !!h.opts.catastrophe });
      return;
    }
    this.breakObject(obj, at, h.opts);
  }

  private wobble(obj: CityObject, amp: number): void {
    obj.wobbleT = 0;
    obj.wobbleAmp = Math.max(amp, obj.wobbleAmp * 0.5);
    this.scene.wake(obj);
  }

  /**
   * Stages of destruction (§5.3): parts assigned to each reached stage pop off, the object leans further and darkens.
   * A big hit that skips stages plays every skipped stage at once. Stages give no meter credit.
   */
  private applyStage(obj: CityObject, from: number, to: number, at: Vector3): void {
    for (const pi of obj.parts) {
      if (pi.detached || !pi.slot || pi.stage <= from || pi.stage > to) continue;
      this.spawnPart(obj, pi, at, 0.6, 'pop', undefined);
      pi.slot.batch.free(pi.slot.index);
      pi.slot = null;
      pi.detached = true;
    }
    if (from === 0) {
      // lean away from the first hit that staged it
      let ax = obj.pos.x - at.x;
      let az = obj.pos.z - at.z;
      const len = Math.hypot(ax, az);
      if (len < 0.01) {
        ax = rand(-1, 1);
        az = rand(-1, 1);
      }
      const l2 = Math.hypot(ax, az) || 1;
      // rotate about the axis perpendicular to the push so the top tips away
      obj.leanX = az / l2;
      obj.leanZ = -ax / l2;
    }
    if (!obj.moving) obj.tilt.setFromAxisAngle(this.v.set(obj.leanX, 0, obj.leanZ), (STAGE_LEAN_DEG[Math.min(to, 3)] ?? 6) * DEG);
    obj.darken = STAGE_DARKEN[Math.min(to, 3)] ?? 0.15;
    obj.colorDirty = true;
    this.scene.wake(obj);
    const c = obj.center(this.v);
    this.fx.puff(c.x, c.y + obj.height * 0.3, c.z, obj.size === 'small' ? 0.6 : 1, 4 + to * 2);
    if (to >= 2 && !this.staged.includes(obj)) {
      obj.stageFxT = 0;
      obj.stageWobbleT = 0;
      this.staged.push(obj);
    }
    this.bus.emit('objectStage', { id: obj.id, at: c.clone(), stage: to, stages: obj.stages, material: obj.material });
  }

  /** Lingering stage effects: a cartoon smoke puff every 2 s, and at the last stage dizzy stars and a wobble. */
  private updateStaged(dt: number): void {
    for (let i = this.staged.length - 1; i >= 0; i--) {
      const o = this.staged[i]!;
      // gone, hidden, or replaced by a fresh copy in the rescue rebuild
      if (!o.alive || o.hidden || this.scene.objects[o.id] !== o) {
        this.staged.splice(i, 1);
        continue;
      }
      o.stageFxT -= dt;
      const last = o.stage >= 3 || o.stage >= o.stages;
      if (o.stageFxT <= 0) {
        if (last) {
          o.stageFxT = STAGE_DIZZY_EVERY_S;
          this.fx.dizzyStars(o.pos.x, o.pos.y + o.height + 0.6, o.pos.z, Math.max(0.8, o.radius * 0.35), this.time);
        } else {
          o.stageFxT = STAGE_SMOKE_PUFF_EVERY_S;
          this.fx.puff(o.pos.x + rand(-0.4, 0.4), o.pos.y + o.height * 0.9, o.pos.z + rand(-0.4, 0.4), 0.45, 2);
        }
      }
      if (last && !o.moving) {
        o.stageWobbleT -= dt;
        if (o.stageWobbleT <= 0) {
          o.stageWobbleT = STAGE_IDLE_WOBBLE_EVERY_S;
          this.wobble(o, 0.04);
        }
      }
    }
  }

  /** Break: score it, then pop apart (or topple first, or crumple first). */
  breakObject(obj: CityObject, at: Vector3, opts: HitOpts): void {
    obj.hp = 0;
    let pts = 0;
    let credit = 0;
    let chain = 0;
    if (this.level && this.scoring) {
      const r = this.level.registerBreak(obj.maxHp);
      pts = r.points;
      credit = r.meter;
      chain = r.chain;
    }
    const c = obj.center(this.v).clone();
    this.bus.emit('objectBroken', {
      id: obj.id,
      at: c,
      material: obj.material,
      size: obj.size,
      points: pts,
      meter: credit,
      chain,
      family: opts.family,
      byCatastrophe: !!opts.catastrophe,
      archetype: obj.archetype,
    });
    if (obj.def.breakStyle === 'topple' && !obj.moving) {
      this.startTopple(obj, at, opts);
      return;
    }
    if (obj.def.breakStyle === 'crumple' || (obj.material === 'basic' && opts.family === 'rocket' && !opts.catastrophe)) {
      obj.state = 'toppling'; // not targetable while it squashes
      this.scene.removeBody(obj);
      this.crumples.push({ obj, t: 0, at: at.clone(), opts });
      this.scene.wake(obj);
      return;
    }
    this.popApart(obj, at, opts);
  }

  private startTopple(obj: CityObject, at: Vector3, opts: HitOpts): void {
    const R = this.physics.R;
    obj.state = 'toppling';
    this.scene.removeBody(obj);
    obj.updateMatrix();
    obj.tilt.copy(obj.quat);
    obj.rotY = 0;
    const body = this.physics.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(obj.pos.x, obj.pos.y, obj.pos.z)
        .setRotation({ x: obj.quat.x, y: obj.quat.y, z: obj.quat.z, w: obj.quat.w })
        .setAngularDamping(0.1),
    );
    for (const b of obj.colliders) {
      const cd = R.ColliderDesc.cuboid(Math.max(0.1, b.s[0] / 2), Math.max(0.1, b.s[1] / 2), Math.max(0.1, b.s[2] / 2))
        .setTranslation(b.p[0], b.p[1], b.p[2])
        .setCollisionGroups(groups(G.TOPPLE, G.GROUND | G.STATIC | G.KINEMATIC | G.DEBRIS))
        .setFriction(0.9)
        .setDensity(0.5);
      if (b.r) cd.setRotation(eulerToQuat(b.r[0], b.r[1], b.r[2]));
      this.physics.world.createCollider(cd, body);
    }
    // tip away from the hit
    const away = this.v.set(obj.pos.x - at.x, 0, obj.pos.z - at.z);
    if (away.lengthSq() < 0.01) away.set(rand(-1, 1), 0, rand(-1, 1));
    away.normalize();
    const axis = new Vector3().crossVectors(UP, away).normalize();
    const mega = obj.size === 'mega';
    const speed = mega ? 0.45 : obj.size === 'huge' ? 0.9 : 1.3;
    body.setAngvel({ x: axis.x * speed, y: 0, z: axis.z * speed }, true);
    body.setLinvel({ x: away.x * 0.5, y: 0.6, z: away.z * 0.5 }, true);
    this.topples.push({ obj, body, t: 0, family: opts.family, catastrophe: !!opts.catastrophe });
    this.scene.wake(obj);
    if (obj.size === 'huge' || mega) this.bus.emit('shake', { strength: mega ? 0.6 : 0.25 });
  }

  update(dt: number): void {
    this.time += dt;
    for (const o of this.scene.objects) if (o.crushCooldown > 0) o.crushCooldown -= dt;
    this.updateStaged(dt);

    for (let i = this.crumples.length - 1; i >= 0; i--) {
      const c = this.crumples[i]!;
      c.t += dt;
      c.obj.squash = Math.max(0.55, 1 - c.t / 0.15 * 0.45);
      this.scene.sync(c.obj);
      if (c.t >= 0.15) {
        this.crumples.splice(i, 1);
        c.obj.squash = 1;
        this.popApart(c.obj, c.at, c.opts);
      }
    }

    for (let i = this.topples.length - 1; i >= 0; i--) {
      const tp = this.topples[i]!;
      tp.t += dt;
      const t = tp.body.translation();
      const r = tp.body.rotation();
      tp.obj.pos.set(t.x, t.y, t.z);
      tp.obj.tilt.set(r.x, r.y, r.z, r.w);
      this.scene.sync(tp.obj);
      const upY = this.v.set(0, 1, 0).applyQuaternion(tp.obj.tilt).y;
      const av = tp.body.angvel();
      const spin = Math.hypot(av.x, av.y, av.z);
      const landed = upY < 0.42 || tp.t > TOPPLE_MAX_S * (tp.obj.size === 'mega' ? 2.2 : 1) || (tp.t > 0.9 && spin < 0.15);
      if (landed) {
        this.topples.splice(i, 1);
        const lv = tp.body.linvel();
        tp.obj.velocity.set(lv.x, lv.y, lv.z);
        this.physics.world.removeRigidBody(tp.body);
        const at = tp.obj.center(new Vector3());
        at.y = 0.5;
        this.popApart(tp.obj, at, { family: tp.family, catastrophe: tp.catastrophe, push: 0.7 });
        if (tp.obj.size === 'mega') {
          for (let k = 0; k < 3; k++) setTimeout(() => this.fx.confettiBurst(at.x + rand(-6, 6), 8 + k * 4, at.z + rand(-6, 6), 60, 1.6), k * 350);
          this.bus.emit('shake', { strength: 1.0 });
        } else {
          this.bus.emit('shake', { strength: 0.35 });
        }
      }
    }
  }

  /** Remove the intact object and launch every part as debris. */
  popApart(obj: CityObject, at: Vector3, opts: HitOpts): void {
    this.scene.removeBody(obj);
    obj.updateMatrix();
    obj.state = 'broken';
    const style = styleFor(obj, opts);
    const push = opts.push ?? (opts.catastrophe ? 1.4 : 1);
    const toastedFrom = opts.family === 'laser' && (obj.material === 'wood' || (obj.material === 'basic' && !opts.catastrophe));
    // budget: skip tiny decorative parts first if the break is huge
    const live = obj.parts.filter((pi) => pi.slot && !pi.detached);
    const maxPieces = Math.max(12, Math.floor(this.debris.activeBudget * 0.45));
    live.sort((a, b) => vol(b) - vol(a));
    live.forEach((pi, idx) => {
      if (idx < maxPieces) this.spawnPart(obj, pi, at, push, style, opts, toastedFrom);
      if (pi.slot) {
        pi.slot.batch.free(pi.slot.index);
        pi.slot = null;
      }
    });
    const c = obj.center(this.v);
    const big = obj.size === 'large' || obj.size === 'huge' || obj.size === 'mega';
    const scale = big ? 2 : obj.size === 'medium' ? 1.3 : 0.8;
    this.fx.puff(c.x, c.y, c.z, scale, big ? 10 : 6);
    this.fx.confettiBurst(c.x, c.y + 0.5, c.z, big ? 40 : obj.size === 'medium' ? 22 : 10, big ? 1.3 : 1);
    if (style === 'shatter') this.fx.sparkle(c.x, c.y, c.z, big ? 24 : 12, '#BDEBFF', obj.radius * 0.6, 0.6);
    if (toastedFrom) for (let i = 0; i < 3; i++) this.fx.toastSparks(c.x + rand(-1, 1), c.y + rand(0, 1), c.z + rand(-1, 1));
    if (obj.def.confettiBurst) {
      this.fx.confettiBurst(c.x, c.y + 2, c.z, 80, 1.8);
      this.fx.sparkle(c.x, c.y + 2, c.z, 20, '#FFD23F', 3, 0.8);
    }
    if (style === 'splinter') {
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.spawnBit('box', 'wood', obj.parts[0]?.base ?? this.c.set(PALETTE.wood[0]), c, [0.14, 0.14, rand(0.5, 0.9)], push);
    } else if (style === 'crumple') {
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        if (i % 2) this.spawnBit('cyl', 'plain', this.c.set(PALETTE.bolts), c, [0.35, 0.25, 0.35], push);
        else this.spawnBit('cyl', 'metal', this.c.set(PALETTE.metal[1]), c, [0.2, 0.7, 0.2], push);
      }
    }
    if (big && obj.size !== 'mega') this.bus.emit('shake', { strength: 0.2 });
    obj.velocity.set(0, 0, 0);
  }

  private spawnBit(shape: 'box' | 'cyl', kind: 'wood' | 'plain' | 'metal', color: Color, c: Vector3, size: [number, number, number], push: number): void {
    this.q.setFromEuler(EUL.set(rand(0, 6), rand(0, 6), rand(0, 6)));
    this.p.set(c.x + rand(-0.5, 0.5), c.y + rand(0, 0.6), c.z + rand(-0.5, 0.5));
    this.s.set(size[0], size[1], size[2]);
    this.debris.spawn(shape, kind, color, this.p, this.q, this.s, {
      vx: rand(-5, 5) * push,
      vy: rand(4, 8),
      vz: rand(-5, 5) * push,
      ax: rand(-8, 8),
      ay: rand(-8, 8),
      az: rand(-8, 8),
    });
  }

  /** Launch one part as debris (glass shatters into shards; long boxes split into blocks). */
  private spawnPart(obj: CityObject, pi: PartInst, at: Vector3, push: number, style: string, opts: HitOpts | undefined, toasted = false): void {
    this.scene.partMatrix(obj, pi, this.m);
    this.m.decompose(this.p, this.q, this.s);
    const color = this.c.copy(pi.base);
    if (obj.toasted > 0 || toasted) color.multiplyScalar(0.78);
    if (obj.darken > 0) color.multiplyScalar(1 - obj.darken);
    const shape = pi.part.shape;
    const kind = pi.part.kind;
    const isGlass = kind === 'glass' && style === 'shatter';
    const maxDim = Math.max(this.s.x, this.s.y, this.s.z);
    let pieces = 1;
    if (isGlass) pieces = 2 + Math.floor(Math.random() * 3);
    else if (shape === 'box' && maxDim > 4.5) pieces = Math.min(4, Math.ceil(maxDim / 3));
    const axis = this.s.x === maxDim ? 0 : this.s.y === maxDim ? 1 : 2;
    const base = this.p.clone();
    const size = this.s.clone();
    const rot = this.q.clone();
    const axisVec = new Vector3(axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0).applyQuaternion(rot);
    const pieceLen = maxDim / pieces;
    const pieceSize = size.clone();
    pieceSize.setComponent(axis, pieceLen);
    const inherit = obj.velocity;
    const launch = opts?.launch;
    for (let k = 0; k < pieces; k++) {
      const off = (k - (pieces - 1) / 2) * pieceLen;
      const pos = this.p.copy(base).addScaledVector(axisVec, off);
      const dir = this.v.set(pos.x - at.x, 0, pos.z - at.z);
      if (dir.lengthSq() < 0.01) dir.set(rand(-1, 1), 0, rand(-1, 1));
      dir.normalize();
      const sp = rand(2.5, 6) * push;
      let vx = dir.x * sp + inherit.x + rand(-1, 1);
      let vz = dir.z * sp + inherit.z + rand(-1, 1);
      const vy = rand(3, 7) * Math.min(1.5, push) + Math.max(0, inherit.y);
      if (launch) {
        vx += launch.x;
        vz += launch.z;
      }
      const shardSize = isGlass ? pieceSize.clone().multiplyScalar(rand(0.7, 0.95)) : pieceSize;
      this.debris.spawn(isGlass || pieces > 1 ? 'box' : shape, kind, color, pos, rot, shardSize, {
        shard: isGlass,
        vx,
        vy,
        vz,
        ax: rand(-6, 6),
        ay: rand(-6, 6),
        az: rand(-6, 6),
      });
    }
  }

  /** Debris crush: hard landings deal a little damage to any material (capped). */
  crush(objectId: number, force: number): void {
    const obj = this.scene.objects[objectId];
    if (!obj || !obj.targetable || obj.crushCooldown > 0 || obj.material === 'protected') return;
    obj.crushCooldown = DEBRIS_CRUSH_COOLDOWN_S;
    const amount = Math.min(DEBRIS_CRUSH_MAX, Math.max(1, force / 120));
    this.hit(objectId, { kind: 'debris', power: 1, damage: amount }, obj.center(new Vector3()), { quiet: true });
  }

  clear(): void {
    for (const t of this.topples) {
      try {
        this.physics.world.removeRigidBody(t.body);
      } catch {
        /* world may already be reset */
      }
    }
    this.topples = [];
    this.crumples = [];
    this.staged = [];
    this.queue = [];
  }

  get toppling(): number {
    return this.topples.length;
  }
}

const EUL = new Euler();

function vol(pi: PartInst): number {
  return pi.part.s[0] * pi.part.s[1] * pi.part.s[2];
}

function styleFor(obj: CityObject, opts: HitOpts): 'pop' | 'splinter' | 'shatter' | 'crumple' {
  // basic toys break in the style of whatever hit them last (§4.1); catastrophes give a plain pop
  if (obj.material === 'basic') {
    if (opts.catastrophe || !opts.family) return 'pop';
    return opts.family === 'laser' ? 'splinter' : opts.family === 'rail' ? 'shatter' : 'crumple';
  }
  const s = obj.def.breakStyle;
  if (s === 'splinter' || s === 'shatter' || s === 'crumple' || s === 'pop') return s;
  // topple lands then breaks in its material's style
  if (obj.material === 'glass') return 'shatter';
  if (obj.material === 'wood') return 'splinter';
  if (obj.material === 'metal') return 'crumple';
  return 'pop';
}

export function familyFor(material: string): Family | null {
  for (const [f, m] of Object.entries(FAMILY_BEATS)) if (m === material) return f as Family;
  return null;
}
