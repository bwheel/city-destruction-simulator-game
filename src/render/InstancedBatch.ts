// One InstancedMesh per (shape, kind) with slot alloc/free. The whole city is ~15–20 draw calls.
import { type Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type Matrix4, type Scene } from 'three';
import type { Kind, Shape } from '../city/builders/kit';
import { ZERO_SCALE } from '../core/math';
import { KIND_ORDER, kindMaterials, unitGeometries } from './materials';

export interface Slot {
  batch: InstancedBatch;
  index: number;
}

export class InstancedBatch {
  readonly mesh: InstancedMesh;
  private freeList: number[] = [];
  private high = 0;
  private matDirty = false;
  private colDirty = false;
  private minDirty = Infinity;
  private maxDirty = -1;
  live = 0;

  constructor(
    readonly shape: Shape,
    readonly kind: Kind,
    readonly capacity: number,
  ) {
    const geo = unitGeometries()[shape];
    this.mesh = new InstancedMesh(geo, kindMaterials()[kind], capacity);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    this.mesh.instanceColor.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = kind !== 'glass' && kind !== 'glow';
    this.mesh.receiveShadow = kind !== 'glow';
    this.mesh.renderOrder = KIND_ORDER[kind];
    this.mesh.name = `batch:${shape}:${kind}`;
  }

  alloc(): number {
    let idx = this.freeList.pop();
    if (idx === undefined) {
      if (this.high >= this.capacity) return -1;
      idx = this.high++;
      this.mesh.count = this.high;
    }
    this.live++;
    return idx;
  }

  free(idx: number): void {
    this.mesh.setMatrixAt(idx, ZERO_SCALE);
    this.markMat(idx);
    this.freeList.push(idx);
    this.live--;
  }

  setMatrix(idx: number, m: Matrix4): void {
    this.mesh.setMatrixAt(idx, m);
    this.markMat(idx);
  }

  getMatrix(idx: number, out: Matrix4): Matrix4 {
    this.mesh.getMatrixAt(idx, out);
    return out;
  }

  setColor(idx: number, c: Color): void {
    this.mesh.setColorAt(idx, c);
    this.colDirty = true;
  }

  private markMat(idx: number): void {
    this.matDirty = true;
    if (idx < this.minDirty) this.minDirty = idx;
    if (idx > this.maxDirty) this.maxDirty = idx;
  }

  /** Upload only what changed this frame. */
  flush(): void {
    if (this.matDirty) {
      const attr = this.mesh.instanceMatrix;
      attr.clearUpdateRanges();
      attr.addUpdateRange(this.minDirty * 16, (this.maxDirty - this.minDirty + 1) * 16);
      attr.needsUpdate = true;
      this.matDirty = false;
      this.minDirty = Infinity;
      this.maxDirty = -1;
    }
    if (this.colDirty && this.mesh.instanceColor) {
      this.mesh.instanceColor.clearUpdateRanges();
      this.mesh.instanceColor.needsUpdate = true;
      this.colDirty = false;
    }
  }

  /** Free everything (level unload). */
  clear(): void {
    this.freeList = [];
    this.high = 0;
    this.live = 0;
    this.mesh.count = 0;
  }
}

const CAPACITY: Record<Shape, Record<Kind, number>> = {
  box: { wood: 9000, metal: 7000, plain: 12000, glass: 5000, glow: 2000, basic: 7000 },
  cyl: { wood: 2500, metal: 2500, plain: 3500, glass: 1200, glow: 400, basic: 1500 },
  sphere: { wood: 2500, metal: 800, plain: 3000, glass: 1200, glow: 1200, basic: 600 },
  wedge: { wood: 800, metal: 400, plain: 2000, glass: 600, glow: 100, basic: 600 },
  cone: { wood: 1500, metal: 800, plain: 1500, glass: 400, glow: 100, basic: 800 },
};

/** All batches, created lazily the first time a (shape, kind) is used. */
export class BatchSet {
  private batches = new Map<string, InstancedBatch>();
  constructor(private readonly scene: Scene) {}

  get(shape: Shape, kind: Kind): InstancedBatch {
    const key = `${shape}:${kind}`;
    let b = this.batches.get(key);
    if (!b) {
      b = new InstancedBatch(shape, kind, CAPACITY[shape][kind]);
      this.batches.set(key, b);
      this.scene.add(b.mesh);
    }
    return b;
  }

  alloc(shape: Shape, kind: Kind): Slot | null {
    const batch = this.get(shape, kind);
    const index = batch.alloc();
    return index < 0 ? null : { batch, index };
  }

  flush(): void {
    for (const b of this.batches.values()) b.flush();
  }

  clear(): void {
    for (const b of this.batches.values()) b.clear();
  }

  setShadows(on: boolean): void {
    for (const b of this.batches.values()) b.mesh.castShadow = on && b.kind !== 'glass' && b.kind !== 'glow';
  }

  get liveCount(): number {
    let n = 0;
    for (const b of this.batches.values()) n += b.live;
    return n;
  }
}
