// Rapier world: fixed step, collision groups, contact-force events, hit-test queries (§11.6).
import RAPIER from '@dimforge/rapier3d-compat';
import type { Quaternion, Vector3 } from 'three';
import type { ColliderBox } from '../city/builders/kit';
import { PHYSICS_DT } from '../data/tuning';

export type Rapier = typeof RAPIER;

export const G = { GROUND: 1, STATIC: 2, KINEMATIC: 4, DEBRIS: 8, TOPPLE: 16 } as const;
export const groups = (member: number, filter: number): number => ((member & 0xffff) << 16) | (filter & 0xffff);
/** Queries see the ground, intact objects and vehicles (never debris). */
export const QUERY_GROUPS = groups(0xffff, G.GROUND | G.STATIC | G.KINEMATIC);
export const QUERY_OBJECTS = groups(0xffff, G.STATIC | G.KINEMATIC);

let rapier: Rapier | null = null;
export async function initRapier(): Promise<Rapier> {
  if (!rapier) {
    await RAPIER.init();
    rapier = RAPIER;
  }
  return rapier;
}

export interface RayHit {
  objectId: number; // −1 = ground
  toi: number;
  x: number;
  y: number;
  z: number;
}

export class PhysicsWorld {
  world: RAPIER.World;
  queue: RAPIER.EventQueue;
  /** collider handle → CityObject id */
  readonly owner = new Map<number, number>();
  /** collider handle → debris record id */
  readonly debrisOwner = new Map<number, number>();
  groundHandle = -1;
  debrisDebris = true;

  constructor(readonly R: Rapier) {
    this.world = new R.World({ x: 0, y: -9.81 * 1.6, z: 0 });
    this.world.timestep = PHYSICS_DT;
    this.queue = new R.EventQueue(true);
    this.createGround();
  }

  version(): string {
    return this.R.version();
  }

  reset(): void {
    this.world.free();
    this.queue.free();
    this.owner.clear();
    this.debrisOwner.clear();
    this.world = new this.R.World({ x: 0, y: -9.81 * 1.6, z: 0 });
    this.world.timestep = PHYSICS_DT;
    this.queue = new this.R.EventQueue(true);
    this.createGround();
  }

  private createGround(): void {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.fixed().setTranslation(0, -1, 0));
    const col = this.world.createCollider(
      this.R.ColliderDesc.cuboid(2000, 1, 2000).setFriction(0.9).setRestitution(0.25).setCollisionGroups(groups(G.GROUND, G.DEBRIS | G.TOPPLE)),
      body,
    );
    this.groundHandle = col.handle;
  }

  debrisGroups(): number {
    return groups(G.DEBRIS, G.GROUND | G.STATIC | G.KINEMATIC | G.TOPPLE | (this.debrisDebris ? G.DEBRIS : 0));
  }

  /** Fixed (static) or kinematic body for an intact object with cuboid colliders in object space. */
  createObjectBody(id: number, pos: Vector3, rot: Quaternion, boxes: readonly ColliderBox[], kinematic: boolean): RAPIER.RigidBody {
    const desc = kinematic ? this.R.RigidBodyDesc.kinematicPositionBased() : this.R.RigidBodyDesc.fixed();
    desc.setTranslation(pos.x, pos.y, pos.z).setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w });
    const body = this.world.createRigidBody(desc);
    const grp = kinematic ? groups(G.KINEMATIC, G.DEBRIS | G.TOPPLE) : groups(G.STATIC, G.DEBRIS | G.TOPPLE);
    for (const b of boxes) {
      const cd = this.R.ColliderDesc.cuboid(Math.max(0.05, b.s[0] / 2), Math.max(0.05, b.s[1] / 2), Math.max(0.05, b.s[2] / 2))
        .setTranslation(b.p[0], b.p[1], b.p[2])
        .setCollisionGroups(grp)
        .setFriction(0.8);
      if (b.r) {
        const q = eulerToQuat(b.r[0], b.r[1], b.r[2]);
        cd.setRotation(q);
      }
      const col = this.world.createCollider(cd, body);
      this.owner.set(col.handle, id);
    }
    return body;
  }

  removeBody(body: RAPIER.RigidBody): void {
    const n = body.numColliders();
    for (let i = 0; i < n; i++) {
      const c = body.collider(i);
      this.owner.delete(c.handle);
      this.debrisOwner.delete(c.handle);
    }
    this.world.removeRigidBody(body);
  }

  step(): void {
    this.world.step(this.queue);
  }

  /** Contact forces between debris and intact objects (debris crush). */
  drainForces(cb: (objectId: number, force: number) => void): void {
    this.queue.drainContactForceEvents((e) => {
      const h1 = e.collider1();
      const h2 = e.collider2();
      const o1 = this.owner.get(h1);
      const o2 = this.owner.get(h2);
      const d1 = this.debrisOwner.has(h1);
      const d2 = this.debrisOwner.has(h2);
      if (o1 !== undefined && d2) cb(o1, e.totalForceMagnitude());
      else if (o2 !== undefined && d1) cb(o2, e.totalForceMagnitude());
    });
    this.queue.drainCollisionEvents(() => {});
  }

  /** First thing along a ray: an object, the ground (−1), or null (sky). */
  castRay(o: Vector3, d: Vector3, maxToi = 2000, objectsOnly = false): RayHit | null {
    const ray = new this.R.Ray({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z });
    const hit = this.world.castRay(ray, maxToi, true, undefined, objectsOnly ? QUERY_OBJECTS : QUERY_GROUPS);
    if (!hit) return null;
    const toi = hit.timeOfImpact;
    const id = hit.collider.handle === this.groundHandle ? -1 : (this.owner.get(hit.collider.handle) ?? -1);
    return { objectId: id, toi, x: o.x + d.x * toi, y: o.y + d.y * toi, z: o.z + d.z * toi };
  }

  /** Every object along a ray, nearest first (deduplicated). */
  objectsAlongRay(o: Vector3, d: Vector3, maxToi: number, out: Map<number, number>): void {
    const ray = new this.R.Ray({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z });
    this.world.intersectionsWithRay(
      ray,
      maxToi,
      true,
      (hit) => {
        const id = this.owner.get(hit.collider.handle);
        if (id !== undefined) {
          const prev = out.get(id);
          if (prev === undefined || hit.timeOfImpact < prev) out.set(id, hit.timeOfImpact);
        }
        return true;
      },
      undefined,
      QUERY_OBJECTS,
    );
  }

  /** Every object whose collider overlaps a sphere. */
  objectsInSphere(x: number, y: number, z: number, r: number, out: Set<number>): void {
    const shape = new this.R.Ball(r);
    this.world.intersectionsWithShape(
      { x, y, z },
      { x: 0, y: 0, z: 0, w: 1 },
      shape,
      (col) => {
        const id = this.owner.get(col.handle);
        if (id !== undefined) out.add(id);
        return true;
      },
      undefined,
      QUERY_OBJECTS,
    );
  }

  get bodyCount(): number {
    return this.world.bodies.len();
  }
}

export function eulerToQuat(x: number, y: number, z: number): { x: number; y: number; z: number; w: number } {
  // XYZ order, matching three's default Euler
  const c1 = Math.cos(x / 2);
  const c2 = Math.cos(y / 2);
  const c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2);
  const s2 = Math.sin(y / 2);
  const s3 = Math.sin(z / 2);
  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}
