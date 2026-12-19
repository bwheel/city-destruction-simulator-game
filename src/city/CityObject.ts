// Runtime city object: parts as instance slots, a physics body, damage state and visual state.
import type RAPIER from '@dimforge/rapier3d-compat';
import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import type { ArchetypeDef, SizeClass } from '../data/archetypes';
import type { ObjectMaterial } from '../data/materials';
import type { ObjectState } from '../logic/damage';
import type { Slot } from '../render/InstancedBatch';
import type { ColliderBox, Part } from './builders/kit';
import type { PlacedObject } from './CityGenerator';

export interface PartInst {
  part: Part;
  local: Matrix4;
  slot: Slot | null;
  /** base colour (sRGB hex converted) */
  base: Color;
  detached: boolean;
  /** damage stage this part pops off at (0 = stays for the break), from assignStages */
  stage: number;
}

export class CityObject {
  readonly pos = new Vector3();
  rotY = 0;
  /** extra rotation (lean when cracked, spin when lifted, topple pose) */
  readonly tilt = new Quaternion();
  readonly quat = new Quaternion();
  readonly matrix = new Matrix4();
  readonly velocity = new Vector3();
  body: RAPIER.RigidBody | null = null;
  hp: number;
  state: ObjectState = 'intact';
  /** stages of destruction reached so far (§5.3) */
  stage = 0;
  /** stage visuals: lean axis (unit, xz) and timers for smoke puffs, dizzy stars and the idle wobble */
  leanX = 0;
  leanZ = 1;
  stageFxT = 0;
  stageWobbleT = 0;
  wobbleT = 99;
  wobbleAmp = 0;
  /** heat-ray glow (decays) and permanent toasting */
  glow = 0;
  toasted = 0;
  darken = 0;
  highlight = 0;
  shimmer = 0;
  /** extra scale (crumple squash, rebuild pop-in) */
  squash = 1;
  /** per-tag animation transforms (pivot rotations) */
  tagX: Map<string, Matrix4> | null = null;
  moving = false;
  hidden = false;
  /** catastrophes: UFO-lifted objects are not targetable */
  lifted = false;
  crushCooldown = 0;
  /** height of the tallest part and horizontal radius */
  height = 1;
  radius = 1;
  /** system-specific mover state (traffic, trains, site loops) */
  mover: unknown = null;
  colorDirty = true;
  matrixDirty = true;
  /** respawn bookkeeping for trains/cars */
  respawned = false;
  /** rebuild animation: only the first `reveal` parts are drawn */
  reveal = Infinity;

  constructor(
    readonly id: number,
    readonly def: ArchetypeDef,
    readonly placed: PlacedObject,
    readonly parts: PartInst[],
    readonly colliders: ColliderBox[],
    readonly maxHp: number,
    readonly stages: number,
  ) {
    this.hp = maxHp;
  }

  get archetype(): string {
    return this.def.id;
  }
  get material(): ObjectMaterial {
    return this.def.material;
  }
  get size(): SizeClass {
    return this.def.size;
  }
  get minPower(): number {
    return this.def.minPower;
  }
  get alive(): boolean {
    return this.state === 'intact' || this.state === 'cracked';
  }
  get targetable(): boolean {
    return this.alive && !this.hidden && !this.lifted;
  }

  /** world-space centre (roughly mid-height) */
  center(out: Vector3): Vector3 {
    return out.set(0, this.height * 0.45, 0).applyQuaternion(this.quat).add(this.pos);
  }

  updateMatrix(): void {
    this.quat.setFromAxisAngle(Y_AXIS, this.rotY).multiply(this.tilt);
    let sy = this.squash;
    let sxz = 1;
    if (this.wobbleAmp > 0) {
      const k = this.wobbleT / 0.25;
      if (k < 1) {
        const w = this.wobbleAmp * Math.sin(k * Math.PI * 3) * (1 - k);
        sy *= 1 - w;
        sxz = 1 + w * 0.6;
      }
    }
    SCALE.set(sxz * (this.squash < 1 ? 1 + (1 - this.squash) * 0.5 : 1), sy, sxz * (this.squash < 1 ? 1 + (1 - this.squash) * 0.5 : 1));
    this.matrix.compose(this.pos, this.quat, SCALE);
  }
}

const Y_AXIS = new Vector3(0, 1, 0);
const SCALE = new Vector3();
