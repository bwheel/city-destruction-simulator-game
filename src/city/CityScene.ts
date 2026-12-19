// Builds a CityLayout into instanced parts + physics bodies, and keeps object visuals in sync.
import { Box3, Color, Matrix4, Quaternion, Vector3 } from 'three';
import { archetype, hpFor, stagesFor } from '../data/archetypes';
import { assignStages } from '../logic/stages';
import { composeLocal, TMP } from '../core/math';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { BatchSet, Slot } from '../render/InstancedBatch';
import { PALETTE } from '../render/palette';
import { build } from './builders';
import type { ColliderBox, Part } from './builders/kit';
import type { CityLayout, PlacedObject } from './CityGenerator';
import { CityObject, type PartInst } from './CityObject';

const ORANGE = new Color(PALETTE.toast);
const GOLD = new Color(PALETTE.shieldGold);
const WHITE = new Color(0xffffff);
const UNIT_CORNERS = [-0.5, 0.5];

export class CityScene {
  objects: CityObject[] = [];
  private scenerySlots: Slot[] = [];
  /** objects that need a visual update this frame */
  readonly animating = new Set<CityObject>();
  private m = new Matrix4();
  private c = new Color();
  private time = 0;

  constructor(
    private readonly batches: BatchSet,
    private readonly physics: PhysicsWorld,
  ) {}

  load(layout: CityLayout): void {
    this.objects = [];
    this.animating.clear();
    this.scenerySlots = [];
    for (const p of layout.scenery) {
      const slot = this.batches.alloc(p.shape, p.kind);
      if (!slot) continue;
      composeLocal(this.m, p.p, p.s, p.r);
      slot.batch.setMatrix(slot.index, this.m);
      slot.batch.setColor(slot.index, this.c.setHex(p.color));
      this.scenerySlots.push(slot);
    }
    layout.objects.forEach((placed) => this.spawn(placed));
  }

  /** Create (or re-create, for respawns) a city object from its placement. */
  spawn(placed: PlacedObject, reuse?: CityObject): CityObject {
    const def = archetype(placed.archetype);
    const built = build(placed.archetype, placed.seed, placed.opts);
    const stages = stagesFor(def);
    const partStages = assignStages(built.parts, stages);
    const parts: PartInst[] = built.parts.map((part, i) => ({
      part,
      local: composeLocal(new Matrix4(), part.p, part.s, part.r),
      slot: null,
      base: new Color().setHex(part.color),
      detached: false,
      stage: partStages[i] ?? 0,
    }));
    const colliders = built.colliders.length ? built.colliders : aabbCollider(built.parts);
    const maxHp = hpFor(def);
    const id = reuse ? reuse.id : this.objects.length;
    const obj = new CityObject(id, def, placed, parts, colliders, maxHp, stages);
    obj.pos.set(placed.x, placed.y, placed.z);
    obj.rotY = placed.rotY;
    obj.moving = def.moves !== 'none';
    let h = 0;
    let r = 0;
    for (const p of built.parts) {
      h = Math.max(h, p.p[1] + p.s[1] / 2);
      r = Math.max(r, Math.hypot(p.p[0], p.p[2]) + Math.max(p.s[0], p.s[2]) / 2);
    }
    obj.height = Math.max(0.5, h);
    obj.radius = Math.max(0.5, r);
    if (reuse) this.objects[id] = obj;
    else this.objects.push(obj);
    this.attach(obj);
    return obj;
  }

  /** Allocate instance slots and the physics body for an intact object. */
  attach(obj: CityObject): void {
    for (const pi of obj.parts) {
      if (pi.detached || pi.slot) continue;
      pi.slot = this.batches.alloc(pi.part.shape, pi.part.kind);
    }
    obj.updateMatrix();
    if (!obj.body) obj.body = this.physics.createObjectBody(obj.id, obj.pos, obj.quat, obj.colliders, obj.moving);
    obj.colorDirty = true;
    this.sync(obj);
  }

  /** Free every intact slot (break, despawn). Returns nothing; debris takes over the visuals. */
  releaseSlots(obj: CityObject): void {
    for (const pi of obj.parts) {
      if (pi.slot) {
        pi.slot.batch.free(pi.slot.index);
        pi.slot = null;
      }
    }
  }

  removeBody(obj: CityObject): void {
    if (obj.body) {
      this.physics.removeBody(obj.body);
      obj.body = null;
    }
  }

  /** World matrix of one part (object matrix × tag pivot × local). */
  partMatrix(obj: CityObject, pi: PartInst, out: Matrix4): Matrix4 {
    out.copy(obj.matrix);
    const tag = pi.part.tag;
    if (tag && obj.tagX) {
      const tx = obj.tagX.get(tag);
      if (tx) out.multiply(tx);
    }
    return out.multiply(pi.local);
  }

  /** Push matrices and colours of one object into the batches. */
  sync(obj: CityObject): void {
    obj.updateMatrix();
    const glow = obj.glow;
    const hl = obj.highlight > 0 ? obj.highlight * (0.85 + 0.15 * Math.sin(this.time * 6)) : 0;
    for (let i = 0; i < obj.parts.length; i++) {
      const pi = obj.parts[i]!;
      const slot = pi.slot;
      if (!slot) continue;
      if (obj.hidden || i >= obj.reveal) {
        TMP.m1.makeScale(0, 0, 0);
        slot.batch.setMatrix(slot.index, TMP.m1);
        continue;
      }
      slot.batch.setMatrix(slot.index, this.partMatrix(obj, pi, this.m));
      if (obj.colorDirty) {
        const c = this.c.copy(pi.base);
        if (obj.toasted > 0) c.multiplyScalar(1 - 0.22 * obj.toasted);
        if (obj.darken > 0) c.multiplyScalar(1 - obj.darken);
        if (glow > 0) c.lerp(ORANGE, Math.min(1, glow) * 0.75);
        if (obj.shimmer > 0) c.lerp(GOLD, obj.shimmer * 0.7);
        if (hl > 0) c.lerp(WHITE, hl * 0.22);
        slot.batch.setColor(slot.index, c);
      }
    }
    obj.colorDirty = false;
  }

  /** Per-frame visual upkeep: wobble springs, glow decay, highlight shimmer, movers. */
  update(dt: number): void {
    this.time += dt;
    for (const obj of this.animating) {
      let busy = obj.moving;
      if (obj.wobbleAmp > 0) {
        obj.wobbleT += dt;
        if (obj.wobbleT > 0.25) obj.wobbleAmp = 0;
        else busy = true;
      }
      if (obj.glow > 0) {
        obj.glow = Math.max(0, obj.glow - dt * 2.2);
        obj.colorDirty = true;
        busy = true;
      }
      if (obj.shimmer > 0) {
        obj.shimmer = Math.max(0, obj.shimmer - dt * 2);
        obj.colorDirty = true;
        busy = true;
      }
      if (obj.highlight > 0) {
        obj.colorDirty = true;
        busy = true;
      }
      if (obj.tagX) busy = true;
      if (obj.state === 'broken') {
        this.animating.delete(obj);
        continue;
      }
      if (obj.alive || obj.state === 'toppling') this.sync(obj);
      if (!busy && obj.squash === 1) this.animating.delete(obj);
    }
  }

  wake(obj: CityObject): void {
    this.animating.add(obj);
  }

  setHighlight(obj: CityObject | null, prev: CityObject | null): void {
    if (prev && prev !== obj) {
      prev.highlight = 0;
      prev.colorDirty = true;
      this.wake(prev);
    }
    if (obj) {
      obj.highlight = 1;
      this.wake(obj);
    }
  }

  get sceneryCount(): number {
    return this.scenerySlots.length;
  }
}

/** Object-space AABB of all colliding parts (transforming each unit box). */
export function aabbCollider(parts: readonly Part[]): ColliderBox[] {
  const box = new Box3();
  const m = new Matrix4();
  const v = new Vector3();
  let any = false;
  for (const p of parts) {
    if (p.noCollide) continue;
    composeLocal(m, p.p, p.s, p.r);
    for (const x of UNIT_CORNERS) for (const y of UNIT_CORNERS) for (const z of UNIT_CORNERS) {
      box.expandByPoint(v.set(x, y, z).applyMatrix4(m));
      any = true;
    }
  }
  if (!any) return [{ p: [0, 0.5, 0], s: [1, 1, 1] }];
  const c = box.getCenter(new Vector3());
  const s = box.getSize(new Vector3());
  // keep colliders above the ground
  const y0 = Math.max(0, box.min.y);
  const h = Math.max(0.2, box.max.y - y0);
  void c.y;
  return [{ p: [c.x, y0 + h / 2, c.z], s: [s.x, h, s.z] }];
}

export const IDENTITY_Q = new Quaternion();
