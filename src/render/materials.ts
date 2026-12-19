// Toon materials with a 3-step gradient and tiny procedural pattern textures (§8.1).
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  IcosahedronGeometry,
  type Material,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import type { Kind, Shape } from '../city/builders/kit';
import { PALETTE } from './palette';

let gradient: DataTexture | null = null;
export function toonGradient(): DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([110, 190, 255]);
  gradient = new DataTexture(data, 3, 1, RedFormat);
  gradient.minFilter = NearestFilter;
  gradient.magFilter = NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

function canvas(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  draw(g, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.anisotropy = 2;
  return tex;
}

/** Wood grain: soft darker stripes. */
export function woodTexture(): CanvasTexture {
  return canvas(64, (g, s) => {
    g.strokeStyle = 'rgba(150, 70, 20, 0.33)';
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const y = (i + 0.5) * (s / 4);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(s * 0.3, y - 4, s * 0.6, y + 4, s, y);
      g.stroke();
    }
    g.fillStyle = 'rgba(150, 70, 20, 0.25)';
    g.beginPath();
    g.ellipse(s * 0.7, s * 0.4, 5, 3, 0, 0, Math.PI * 2);
    g.fill();
  });
}

/** Glass: diagonal white shine streaks (the texture is mostly white; colour comes from the instance). */
export function glassTexture(): CanvasTexture {
  return canvas(64, (g, s) => {
    g.fillStyle = '#d8ecf7';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,1)';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(s * 0.15, s);
    g.lineTo(s * 0.55, 0);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(s * 0.45, s);
    g.lineTo(s * 0.8, 0);
    g.stroke();
  });
}

/** Metal: round yellow bolt dots near the corners. */
export function metalTexture(): CanvasTexture {
  return canvas(64, (g, s) => {
    g.fillStyle = '#eef1f4';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(80,90,110,0.25)';
    g.lineWidth = 2;
    g.strokeRect(3, 3, s - 6, s - 6);
    g.fillStyle = PALETTE.bolts;
    g.strokeStyle = 'rgba(120,90,0,0.6)';
    g.lineWidth = 1.5;
    for (const [x, y] of [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]] as const) {
      g.beginPath();
      g.arc(x * s, y * s, 5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  });
}

/** Basic toys: a two-tone checker with a glossy corner highlight (colour comes from the instance). */
export function checkerTexture(): CanvasTexture {
  return canvas(64, (g, s) => {
    const n = 4;
    const c = s / n;
    g.fillStyle = 'rgba(30, 30, 60, 0.28)';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x + y) % 2) g.fillRect(x * c, y * c, c, c);
    g.fillStyle = 'rgba(255, 255, 255, 0.55)';
    g.beginPath();
    g.ellipse(s * 0.2, s * 0.16, 7, 3.5, -0.5, 0, Math.PI * 2);
    g.fill();
  });
}

/** Unit gable prism: base 1 wide (X), 1 tall (Y), 1 long (Z), ridge along Z at the top. */
function wedgeGeometry(): BufferGeometry {
  const g = new BufferGeometry();
  const h = 0.5;
  // 6 vertices of a triangular prism, faces listed as triangles (flat shaded)
  const A = [-0.5, -h, -0.5];
  const Bv = [0.5, -h, -0.5];
  const C = [0, h, -0.5];
  const D = [-0.5, -h, 0.5];
  const E = [0.5, -h, 0.5];
  const F = [0, h, 0.5];
  const tris = [
    [A, C, Bv],
    [D, E, F],
    [A, D, F], [A, F, C],
    [Bv, C, F], [Bv, F, E],
    [A, Bv, E], [A, E, D],
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  for (const t of tris) {
    for (const v of t) pos.push(...(v as number[]));
    uv.push(0, 0, 1, 0, 0.5, 1);
  }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

let geoms: Record<Shape, BufferGeometry> | null = null;
export function unitGeometries(): Record<Shape, BufferGeometry> {
  if (geoms) return geoms;
  const sphere = new IcosahedronGeometry(0.5, 1);
  geoms = {
    box: new BoxGeometry(1, 1, 1),
    cyl: new CylinderGeometry(0.5, 0.5, 1, 10),
    sphere,
    wedge: wedgeGeometry(),
    cone: new ConeGeometry(0.5, 1, 10),
  };
  return geoms;
}

let mats: Record<Kind, Material> | null = null;
export function kindMaterials(): Record<Kind, Material> {
  if (mats) return mats;
  const gradientMap = toonGradient();
  mats = {
    wood: new MeshToonMaterial({ color: 0xffffff, gradientMap, map: woodTexture() }),
    metal: new MeshToonMaterial({ color: 0xffffff, gradientMap, map: metalTexture() }),
    plain: new MeshToonMaterial({ color: 0xffffff, gradientMap }),
    basic: new MeshToonMaterial({ color: 0xffffff, gradientMap, map: checkerTexture() }),
    glass: new MeshToonMaterial({ color: 0xffffff, gradientMap, map: glassTexture(), transparent: true, opacity: PALETTE.glassOpacity, depthWrite: false }),
    glow: new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  };
  return mats;
}

/** Order batches render in: opaque first, glow, then glass. */
export const KIND_ORDER: Record<Kind, number> = { wood: 0, metal: 0, plain: 0, basic: 0, glow: 1, glass: 2 };
