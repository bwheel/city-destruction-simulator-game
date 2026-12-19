// Pooled debris: active (dynamic body) → rubble (static instance) → despawn (shrink + sparkle). §11.6
import type RAPIER from '@dimforge/rapier3d-compat';
import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import type { Kind, Shape } from '../city/builders/kit';
import { Pool } from '../core/pool';
import {
  DEBRIS_CRUSH_FORCE_THRESHOLD,
  DEBRIS_MAX_SPEED,
  DEBRIS_SETTLE_S,
  DESPAWN_SHRINK_S,
  GLASS_SHARD_LIFETIME_S,
  RUBBLE_LIFETIME_S,
} from '../data/tuning';
import type { BatchSet, Slot } from '../render/InstancedBatch';
import type { PhysicsWorld } from './PhysicsWorld';

export interface Debris {
  id: number;
  slot: Slot | null;
  body: RAPIER.RigidBody | null;
  shape: Shape;
  kind: Kind;
  size: Vector3;
  pos: Vector3;
  quat: Quaternion;
  state: 'active' | 'rubble' | 'despawn' | 'dead';
  age: number;
  slowFor: number;
  /** shards twinkle away early */
  maxLife: number;
  despawnT: number;
  color: Color;
}

export interface SpawnOpts {
  shard?: boolean;
  /** inherit / impulse */
  vx: number;
  vy: number;
  vz: number;
  ax: number;
  ay: number;
  az: number;
}

export class DebrisSystem {
  readonly active: Debris[] = [];
  readonly rubble: Debris[] = [];
  readonly despawning: Debris[] = [];
  private pool = new Pool<Debris>(() => ({
    id: 0,
    slot: null,
    body: null,
    shape: 'box',
    kind: 'plain',
    size: new Vector3(),
    pos: new Vector3(),
    quat: new Quaternion(),
    state: 'dead',
    age: 0,
    slowFor: 0,
    maxLife: Infinity,
    despawnT: 0,
    color: new Color(),
  }));
  private nextId = 1;
  private m = new Matrix4();
  private s = new Vector3();
  activeBudget = 250;
  rubbleBudget = 1200;
  /** called when a piece despawns (sparkle) */
  onDespawn: ((p: Vector3) => void) | null = null;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly batches: BatchSet,
  ) {}

  spawn(shape: Shape, kind: Kind, color: Color, pos: Vector3, quat: Quaternion, size: Vector3, o: SpawnOpts): Debris | null {
    while (this.active.length >= this.activeBudget) this.toRubble(this.active[0]!);
    while (this.rubble.length >= this.rubbleBudget) this.startDespawn(this.rubble[0]!);
    const slot = this.batches.alloc(shape, kind);
    if (!slot) return null;
    const R = this.physics.R;
    const d = this.pool.get();
    d.id = this.nextId++;
    d.slot = slot;
    d.shape = shape;
    d.kind = kind;
    d.size.copy(size);
    d.pos.copy(pos);
    // never spawn under the ground
    const half = Math.max(size.x, size.y, size.z) * 0.5;
    if (d.pos.y < half * 0.6) d.pos.y = half * 0.6;
    d.quat.copy(quat);
    d.state = 'active';
    d.age = 0;
    d.slowFor = 0;
    d.maxLife = o.shard ? GLASS_SHARD_LIFETIME_S : Infinity;
    d.despawnT = 0;
    d.color.copy(color);
    slot.batch.setColor(slot.index, color);

    const speed = Math.hypot(o.vx, o.vy, o.vz);
    const k = speed > DEBRIS_MAX_SPEED ? DEBRIS_MAX_SPEED / speed : 1;
    const bd = R.RigidBodyDesc.dynamic()
      .setTranslation(d.pos.x, d.pos.y, d.pos.z)
      .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
      .setLinvel(o.vx * k, o.vy * k, o.vz * k)
      .setAngvel({ x: o.ax, y: o.ay, z: o.az })
      .setLinearDamping(0.15)
      .setAngularDamping(0.4)
      .setCcdEnabled(speed > 15);
    const body = this.physics.world.createRigidBody(bd);
    const hx = Math.max(0.05, size.x / 2);
    const hy = Math.max(0.05, size.y / 2);
    const hz = Math.max(0.05, size.z / 2);
    let cd: RAPIER.ColliderDesc;
    switch (shape) {
      case 'cyl':
        cd = R.ColliderDesc.cylinder(hy, Math.max(0.05, (hx + hz) / 2));
        break;
      case 'cone':
        cd = R.ColliderDesc.cone(hy, Math.max(0.05, (hx + hz) / 2));
        break;
      case 'sphere':
        cd = R.ColliderDesc.ball(Math.max(0.05, (hx + hy + hz) / 3));
        break;
      case 'wedge':
        cd = R.ColliderDesc.cuboid(hx, hy * 0.75, hz);
        break;
      default:
        cd = R.ColliderDesc.cuboid(hx, hy, hz);
    }
    cd.setCollisionGroups(this.physics.debrisGroups())
      .setFriction(0.85)
      .setRestitution(0.35)
      .setDensity(0.6)
      .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
      .setContactForceEventThreshold(DEBRIS_CRUSH_FORCE_THRESHOLD);
    const col = this.physics.world.createCollider(cd, body);
    this.physics.debrisOwner.set(col.handle, d.id);
    d.body = body;
    this.active.push(d);
    this.writeMatrix(d, 1);
    return d;
  }

  private writeMatrix(d: Debris, scale: number): void {
    if (!d.slot) return;
    this.s.copy(d.size).multiplyScalar(scale);
    this.m.compose(d.pos, d.quat, this.s);
    d.slot.batch.setMatrix(d.slot.index, this.m);
  }

  private toRubble(d: Debris): void {
    const i = this.active.indexOf(d);
    if (i >= 0) this.active.splice(i, 1);
    if (d.body) {
      this.physics.removeBody(d.body);
      d.body = null;
    }
    if (d.maxLife < Infinity) {
      this.startDespawn(d);
      return;
    }
    d.state = 'rubble';
    d.age = 0;
    this.rubble.push(d);
  }

  startDespawn(d: Debris): void {
    let i = this.rubble.indexOf(d);
    if (i >= 0) this.rubble.splice(i, 1);
    i = this.active.indexOf(d);
    if (i >= 0) this.active.splice(i, 1);
    if (d.body) {
      this.physics.removeBody(d.body);
      d.body = null;
    }
    d.state = 'despawn';
    d.despawnT = 0;
    this.despawning.push(d);
  }

  private kill(d: Debris): void {
    if (d.slot) {
      d.slot.batch.free(d.slot.index);
      d.slot = null;
    }
    d.state = 'dead';
    this.pool.release(d);
  }

  update(dt: number): void {
    // active bodies → instance matrices
    for (let i = this.active.length - 1; i >= 0; i--) {
      const d = this.active[i]!;
      d.age += dt;
      const b = d.body!;
      const t = b.translation();
      const r = b.rotation();
      d.pos.set(t.x, t.y, t.z);
      d.quat.set(r.x, r.y, r.z, r.w);
      this.writeMatrix(d, 1);
      const v = b.linvel();
      const slow = v.x * v.x + v.y * v.y + v.z * v.z < 0.25;
      d.slowFor = slow ? d.slowFor + dt : 0;
      if (d.pos.y < -5 || d.age > d.maxLife || b.isSleeping() || d.slowFor > DEBRIS_SETTLE_S || d.age > 12) this.toRubble(d);
    }
    for (let i = this.rubble.length - 1; i >= 0; i--) {
      const d = this.rubble[i]!;
      d.age += dt;
      if (d.age > RUBBLE_LIFETIME_S) this.startDespawn(d);
    }
    for (let i = this.despawning.length - 1; i >= 0; i--) {
      const d = this.despawning[i]!;
      d.despawnT += dt;
      const k = 1 - d.despawnT / DESPAWN_SHRINK_S;
      if (k <= 0) {
        this.despawning.splice(i, 1);
        if (this.onDespawn && Math.random() < 0.3) this.onDespawn(d.pos);
        this.kill(d);
      } else {
        this.writeMatrix(d, k);
      }
    }
  }

  /** Vacuum everything (rescue). */
  despawnAll(): void {
    for (const d of [...this.active]) this.startDespawn(d);
    for (const d of [...this.rubble]) this.startDespawn(d);
  }

  /** Instant clear (level unload: the batches are cleared separately). */
  clear(): void {
    for (const list of [this.active, this.rubble, this.despawning]) {
      for (const d of list) {
        if (d.body) this.physics.removeBody(d.body);
        d.body = null;
        d.slot = null;
        d.state = 'dead';
        this.pool.release(d);
      }
      list.length = 0;
    }
  }

  get count(): number {
    return this.active.length + this.rubble.length + this.despawning.length;
  }
}
