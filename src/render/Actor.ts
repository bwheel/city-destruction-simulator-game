// A non-destructible animated model (catastrophes, rescue vehicles) drawn from the shared instanced batches.
import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { composeLocal, ZERO_SCALE } from '../core/math';
import { build } from '../city/builders';
import type { BuildOpts, Part } from '../city/builders/kit';
import type { BatchSet, Slot } from './InstancedBatch';

const Y = new Vector3(0, 1, 0);

export class Actor {
  readonly pos = new Vector3();
  rotY = 0;
  readonly tilt = new Quaternion();
  scale = 1;
  readonly root = new Matrix4();
  readonly parts: Part[];
  readonly locals: Matrix4[];
  /** per-tag transforms applied in model space (pivot rotations) */
  readonly tagX = new Map<string, Matrix4>();
  /** per-part override of the local matrix (morphing) */
  overrides: Array<Matrix4 | null> | null = null;
  private slots: Array<Slot | null> = [];
  private m = new Matrix4();
  private q = new Quaternion();
  private s = new Vector3();
  private c = new Color();
  visible = true;
  private colorsDirty = true;
  /** per-part colour overrides (siren flashing) */
  readonly colorOverride = new Map<number, Color>();

  constructor(private readonly batches: BatchSet, id: string, seed = 1, opts: BuildOpts = {}) {
    this.parts = build(id, seed, opts).parts;
    this.locals = this.parts.map((p) => composeLocal(new Matrix4(), p.p, p.s, p.r));
  }

  get allocated(): boolean {
    return this.slots.length > 0;
  }

  show(): void {
    if (this.slots.length) return;
    this.slots = this.parts.map((p) => this.batches.alloc(p.shape, p.kind));
    this.colorsDirty = true;
    this.visible = true;
  }

  hide(): void {
    for (const s of this.slots) if (s) s.batch.free(s.index);
    this.slots = [];
  }

  setPartColor(i: number, hex: string | null): void {
    if (hex === null) this.colorOverride.delete(i);
    else this.colorOverride.set(i, (this.colorOverride.get(i) ?? new Color()).set(hex));
    this.colorsDirty = true;
  }

  partWorld(i: number, out: Vector3): Vector3 {
    const p = this.parts[i];
    if (!p) return out.copy(this.pos);
    this.updateRoot();
    return out.set(p.p[0], p.p[1], p.p[2]).applyMatrix4(this.root);
  }

  private updateRoot(): void {
    this.q.setFromAxisAngle(Y, this.rotY).multiply(this.tilt);
    this.s.setScalar(this.scale);
    this.root.compose(this.pos, this.q, this.s);
  }

  sync(): void {
    if (!this.slots.length) return;
    this.updateRoot();
    for (let i = 0; i < this.parts.length; i++) {
      const slot = this.slots[i];
      if (!slot) continue;
      if (!this.visible) {
        slot.batch.setMatrix(slot.index, ZERO_SCALE);
        continue;
      }
      const part = this.parts[i]!;
      this.m.copy(this.root);
      const tx = part.tag ? this.tagX.get(part.tag) : undefined;
      if (tx) this.m.multiply(tx);
      this.m.multiply(this.overrides?.[i] ?? this.locals[i]!);
      slot.batch.setMatrix(slot.index, this.m);
      if (this.colorsDirty) slot.batch.setColor(slot.index, this.colorOverride.get(i) ?? this.c.setHex(part.color));
    }
    this.colorsDirty = false;
  }
}
