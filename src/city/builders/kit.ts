// Part kit: every toy is built from unit primitives (§5.2). Pure data, no three import.
import type { Rng } from '../../core/rng';
import { hex, PALETTE } from '../../render/palette';

/** Unit shapes. box: 1×1×1. cyl: diameter 1, height 1 (Y axis). sphere: diameter 1. wedge: gable prism, ridge along Z. cone: diameter 1, height 1. */
export type Shape = 'box' | 'cyl' | 'sphere' | 'wedge' | 'cone';
/** Render batch kinds: patterned materials, plain paint, see-through glass, glowing lights, checkered toy blocks. */
export type Kind = 'wood' | 'glass' | 'metal' | 'plain' | 'glow' | 'basic';

export type V3 = [number, number, number];

export interface Part {
  shape: Shape;
  kind: Kind;
  color: number;
  /** centre, local to the object origin (ground centre) */
  p: V3;
  /** size (scale of the unit shape) */
  s: V3;
  /** euler rotation XYZ in radians */
  r?: V3;
  /** repainted by the train-paint cosmetic */
  paint?: boolean;
  /** decorative parts that should not create colliders (wires, glows) */
  noCollide?: boolean;
  /** animation handle (e.g. 'arm', 'drum', 'rotor', 'spin', 'legL') */
  tag?: string;
  /** hand-tuned damage stage this part pops off at (§5.3); 0 = stays for the break */
  stage?: number;
}

export interface ColliderBox {
  p: V3;
  s: V3;
  r?: V3;
}

export interface Built {
  parts: Part[];
  /** explicit colliders; if empty the runtime uses the AABB of the colliding parts */
  colliders: ColliderBox[];
}

export interface PartOpts {
  r?: V3;
  paint?: boolean;
  noCollide?: boolean;
  tag?: string;
  stage?: number;
}

export class Kit {
  parts: Part[] = [];
  colliders: ColliderBox[] = [];
  constructor(public rng: Rng) {}

  add(shape: Shape, kind: Kind, color: number | string, s: V3, p: V3, o: PartOpts = {}): Part {
    const part: Part = { shape, kind, color: typeof color === 'string' ? hex(color) : color, p, s };
    if (o.r) part.r = o.r;
    if (o.paint) part.paint = true;
    if (o.noCollide) part.noCollide = true;
    if (o.tag) part.tag = o.tag;
    if (o.stage !== undefined) part.stage = o.stage;
    this.parts.push(part);
    return part;
  }
  box(kind: Kind, color: number | string, s: V3, p: V3, o?: PartOpts): Part {
    return this.add('box', kind, color, s, p, o);
  }
  cyl(kind: Kind, color: number | string, s: V3, p: V3, o?: PartOpts): Part {
    return this.add('cyl', kind, color, s, p, o);
  }
  sphere(kind: Kind, color: number | string, s: V3, p: V3, o?: PartOpts): Part {
    return this.add('sphere', kind, color, s, p, o);
  }
  wedge(kind: Kind, color: number | string, s: V3, p: V3, o?: PartOpts): Part {
    return this.add('wedge', kind, color, s, p, o);
  }
  cone(kind: Kind, color: number | string, s: V3, p: V3, o?: PartOpts): Part {
    return this.add('cone', kind, color, s, p, o);
  }
  collider(s: V3, p: V3, r?: V3): void {
    this.colliders.push(r ? { s, p, r } : { s, p });
  }
  /** a wheel: cylinder turned on its side (axle along X) */
  wheel(x: number, y: number, z: number, d = 0.9, w = 0.45, color: string = PALETTE.tire): Part {
    return this.cyl('plain', color, [d, w, d], [x, y, z], { r: [0, 0, Math.PI / 2] });
  }
  wood(): string {
    return this.rng.pick(PALETTE.wood);
  }
  glass(): string {
    return this.rng.pick(PALETTE.glass);
  }
  metal(): string {
    return this.rng.pick(PALETTE.metal);
  }
  accent(): string {
    return this.rng.pick(PALETTE.accents);
  }
  toy(): string {
    return this.rng.pick(PALETTE.basic);
  }
  done(): Built {
    return { parts: this.parts, colliders: this.colliders };
  }
}

export interface BuildOpts {
  /** train paint colours (cosmetic) */
  paint?: readonly string[];
  /** power lines: vector to the next pole/pylon in local coordinates */
  wireTo?: [number, number];
  /** fire/police stations: which rescue vehicle to park inside */
  parked?: boolean;
}

export type Builder = (k: Kit, o: BuildOpts) => void;

/** Height of the tallest part top (approximate, ignores rotation). */
export function builtHeight(parts: readonly Part[]): number {
  let h = 0;
  for (const p of parts) h = Math.max(h, p.p[1] + p.s[1] / 2);
  return h;
}

/** Repaint `paint: true` parts with the train paint colours. */
export function applyPaint(parts: Part[], colors: readonly string[]): void {
  let i = 0;
  for (const p of parts) {
    if (p.paint) {
      p.color = hex(colors[i % colors.length]!);
      i++;
    }
  }
}

const GLASS_COLORS = new Set<number>(PALETTE.glass.map(hex));
const BODY_COLORS = new Set<number>([...PALETTE.metal, ...PALETTE.wood].map(hex));

/**
 * Basic toys (§4.1): repaint a built archetype as glossy checkered toy blocks.
 * wood/metal parts, solid glass parts and plain parts in wood/metal colours become the 'basic' kind in seeded
 * primary colours; decorative glass panes become plain light-yellow windows, so a basic toy never shows a glass cue.
 */
export function repaintBasic(parts: Part[], rng: Rng): void {
  const main = rng.int(0, PALETTE.basic.length - 1);
  let i = 0;
  for (const p of parts) {
    const window = p.noCollide && (p.kind === 'glass' || (p.kind === 'plain' && GLASS_COLORS.has(p.color)));
    if (window) {
      p.kind = 'plain';
      p.color = hex(PALETTE.toyWindow);
    } else if (p.kind === 'wood' || p.kind === 'metal' || p.kind === 'glass' || (p.kind === 'plain' && BODY_COLORS.has(p.color))) {
      p.kind = 'basic';
      // two-tone: the body keeps one colour, every other part takes the next one along
      const k = i % 3 === 0 ? main : (main + 1 + (i % 2)) % PALETTE.basic.length;
      p.color = hex(PALETTE.basic[k]!);
      i++;
    }
  }
}
