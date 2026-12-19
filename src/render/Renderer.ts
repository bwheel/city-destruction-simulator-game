// WebGLRenderer, lights, shadows, ground, clouds, resize and pixel ratio (§8.1, §11.6).
import {
  CanvasTexture,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Fog,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshToonMaterial,
  PCFShadowMap,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type PerspectiveCamera,
} from 'three';
import type { Rect } from '../city/CityGenerator';
import { BatchSet } from './InstancedBatch';
import { toonGradient, unitGeometries } from './materials';
import { PALETTE } from './palette';

export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityBudget {
  activeDebris: number;
  rubble: number;
  particles: number;
  shadowMap: number;
  pixelRatio: number;
  debrisDebris: boolean;
}

export function qualityBudget(q: QualityLevel): QualityBudget {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  switch (q) {
    case 'low':
      return { activeDebris: 120, rubble: 600, particles: 800, shadowMap: 0, pixelRatio: 0.85, debrisDebris: false };
    case 'medium':
      return { activeDebris: 250, rubble: 1200, particles: 1500, shadowMap: 1024, pixelRatio: 1.0, debrisDebris: true };
    case 'high':
      return { activeDebris: 400, rubble: 2000, particles: 2500, shadowMap: 2048, pixelRatio: Math.min(dpr, 1.5), debrisDebris: true };
  }
}

export class Renderer {
  readonly gl: WebGLRenderer;
  readonly scene = new Scene();
  readonly batches: BatchSet;
  readonly sun: DirectionalLight;
  readonly hemi: HemisphereLight;
  private ground: Mesh;
  private groundTex: CanvasTexture;
  private clouds: InstancedMesh;
  private cloudData: Array<{ x: number; y: number; z: number; s: number; speed: number; puffs: Array<[number, number, number, number]> }> = [];
  private cloudSpan = 200;
  private tm = new Matrix4();
  private tq = new Quaternion();
  private tp = new Vector3();
  private ts = new Vector3();
  quality: QualityLevel = 'medium';
  rendererString = 'unknown';
  softwareRendering = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.gl.setClearColor(0x000000, 0);
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.scene.fog = new Fog(new Color(PALETTE.skyBottom), 200, 520);
    this.batches = new BatchSet(this.scene);

    this.hemi = new HemisphereLight(0xcfeaff, 0x7ed957, 1.6);
    this.scene.add(this.hemi);
    this.sun = new DirectionalLight(0xfff1d6, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.groundTex = this.makeGroundTexture(PALETTE.grass, PALETTE.gridLine);
    const groundMat = new MeshToonMaterial({ color: 0xffffff, map: this.groundTex, gradientMap: toonGradient() });
    this.ground = new Mesh(new PlaneGeometry(1, 1), groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.ground.renderOrder = -1;
    this.scene.add(this.ground);

    this.clouds = new InstancedMesh(unitGeometries().sphere, new MeshToonMaterial({ color: 0xffffff, gradientMap: toonGradient() }), 64);
    this.clouds.instanceMatrix.setUsage(DynamicDrawUsage);
    this.clouds.frustumCulled = false;
    this.scene.add(this.clouds);

    const ctx = this.gl.getContext();
    try {
      const ext = ctx.getExtension('WEBGL_debug_renderer_info');
      this.rendererString = String(ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER));
    } catch {
      this.rendererString = 'unknown';
    }
    this.softwareRendering = /llvmpipe|swiftshader|software|softpipe/i.test(this.rendererString);
  }

  private makeGroundTexture(base: string, line: string): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = base;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = line;
    g.fillRect(0, 0, 64, 2);
    g.fillRect(0, 0, 2, 64);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  /** Size the ground, fog, sun shadow frustum and clouds to the city. */
  setupForCity(bounds: Rect, groundColor: string, gridColor: string): void {
    const cx = (bounds.x0 + bounds.x1) / 2;
    const cz = (bounds.z0 + bounds.z1) / 2;
    const w = bounds.x1 - bounds.x0;
    const d = bounds.z1 - bounds.z0;
    const size = Math.max(w, d) + 400;
    this.ground.scale.set(size, size, 1);
    this.ground.position.set(cx, 0, cz);
    this.groundTex.dispose();
    this.groundTex = this.makeGroundTexture(groundColor, gridColor);
    this.groundTex.repeat.set(size / 8, size / 8);
    (this.ground.material as MeshToonMaterial).map = this.groundTex;
    (this.ground.material as MeshToonMaterial).needsUpdate = true;

    const r = Math.hypot(w, d) / 2 + 10;
    this.sun.position.set(cx - r * 0.5, r * 1.3, cz + r * 0.7);
    this.sun.target.position.set(cx, 0, cz);
    const cam = this.sun.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = r * 4;
    cam.updateProjectionMatrix();
    (this.scene.fog as Fog).near = r * 2.2;
    (this.scene.fog as Fog).far = r * 5.5;

    this.cloudSpan = r * 2.4;
    this.cloudData = [];
    for (let i = 0; i < 9; i++) {
      const puffs: Array<[number, number, number, number]> = [];
      const n = 3 + (i % 3);
      for (let p = 0; p < n; p++) puffs.push([(p - n / 2) * 4.2, Math.sin(p * 1.7) * 1.2, Math.cos(p * 2.1) * 2, 5 + ((p * 37) % 4)]);
      this.cloudData.push({ x: cx - this.cloudSpan / 2 + (i / 9) * this.cloudSpan, y: 55 + (i % 4) * 8, z: cz - r + ((i * 53) % (2 * r)), s: 1 + (i % 3) * 0.3, speed: 1.2 + (i % 3) * 0.5, puffs });
    }
    this.updateClouds(0, cx);
  }

  updateClouds(dt: number, cx = this.ground.position.x): void {
    const m = this.tm;
    const q = this.tq;
    const p = this.tp;
    const s = this.ts;
    let k = 0;
    for (const c of this.cloudData) {
      c.x += c.speed * dt;
      if (c.x > cx + this.cloudSpan / 2) c.x -= this.cloudSpan;
      for (const [dx, dy, dz, sz] of c.puffs) {
        if (k >= 64) break;
        p.set(c.x + dx * c.s, c.y + dy, c.z + dz);
        s.set(sz * c.s * 1.4, sz * c.s * 0.8, sz * c.s);
        m.compose(p, q, s);
        this.clouds.setMatrixAt(k++, m);
      }
    }
    this.clouds.count = k;
    this.clouds.instanceMatrix.needsUpdate = true;
  }

  applyQuality(q: QualityLevel): void {
    this.quality = q;
    const b = qualityBudget(q);
    this.gl.setPixelRatio(b.pixelRatio);
    const shadows = b.shadowMap > 0;
    this.sun.castShadow = shadows;
    if (shadows && this.sun.shadow.mapSize.x !== b.shadowMap) {
      this.sun.shadow.mapSize.set(b.shadowMap, b.shadowMap);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.batches.setShadows(shadows);
    this.resize();
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.gl.setSize(w, h, false);
  }

  render(camera: PerspectiveCamera): void {
    this.batches.flush();
    this.gl.render(this.scene, camera);
  }

  get drawCalls(): number {
    return this.gl.info.render.calls;
  }
  get triangles(): number {
    return this.gl.info.render.triangles;
  }
}
