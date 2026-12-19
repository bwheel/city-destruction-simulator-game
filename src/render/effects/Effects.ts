// Pooled, instanced cartoon effects (§8.3): puffs, confetti, sparkles, beams, rings, craters, water.
import {
  AdditiveBlending,
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  Euler,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  MeshToonMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  type Scene,
  TorusGeometry,
  Vector3,
} from 'three';
import { pick, rand } from '../../core/math';
import { toonGradient, unitGeometries } from '../materials';
import { PALETTE } from '../palette';

interface Particle {
  px: number; py: number; pz: number;
  vx: number; vy: number; vz: number;
  g: number;
  drag: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  spin: number;
  rx: number; ry: number; rz: number;
  flat: boolean;
}

/** One instanced mesh of short-lived particles. */
class ParticleMesh {
  readonly mesh: InstancedMesh;
  private ps: Particle[] = [];
  private free: Particle[] = [];
  private m = new Matrix4();
  private q = new Quaternion();
  private p = new Vector3();
  private s = new Vector3();
  private c = new Color();
  limit: number;

  constructor(scene: Scene, geo: BufferGeometry, mat: Material, readonly capacity: number, shadows = false) {
    this.limit = capacity;
    this.mesh = new InstancedMesh(geo, mat, capacity);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.castShadow = shadows;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }

  get alive(): number {
    return this.ps.length;
  }

  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, color: string | Color, g = 0, drag = 0, spin = 0, flat = false): void {
    if (this.ps.length >= Math.min(this.capacity, this.limit)) return;
    const p = this.free.pop() ?? ({} as Particle);
    p.px = x; p.py = y; p.pz = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = 0;
    p.max = life;
    p.s0 = s0;
    p.s1 = s1;
    p.g = g;
    p.drag = drag;
    p.spin = spin;
    p.rx = Math.random() * 6;
    p.ry = Math.random() * 6;
    p.rz = Math.random() * 6;
    p.flat = flat;
    const idx = this.ps.length;
    this.ps.push(p);
    if (typeof color === 'string') this.c.set(color);
    else this.c.copy(color);
    this.mesh.setColorAt(idx, this.c);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    let w = 0;
    const colors = this.mesh.instanceColor;
    for (let i = 0; i < this.ps.length; i++) {
      const p = this.ps[i]!;
      p.life += dt;
      if (p.life >= p.max) {
        this.free.push(p);
        continue;
      }
      const k = p.life / p.max;
      p.vy -= p.g * dt;
      const dr = 1 - p.drag * dt;
      p.vx *= dr; p.vy *= dr; p.vz *= dr;
      p.px += p.vx * dt; p.py += p.vy * dt; p.pz += p.vz * dt;
      if (p.py < 0.05 && p.g > 0) {
        p.py = 0.05;
        p.vy *= -0.3;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      p.rx += p.spin * dt;
      p.ry += p.spin * 0.7 * dt;
      const size = p.s0 + (p.s1 - p.s0) * k;
      this.q.setFromEuler(EUL.set(p.rx, p.ry, p.flat ? p.rz : p.rz));
      this.p.set(p.px, p.py, p.pz);
      this.s.setScalar(Math.max(0.0001, size));
      this.m.compose(this.p, this.q, this.s);
      if (w !== i && colors) {
        // compact: move colour down with the particle
        colors.setXYZ(w, colors.getX(i), colors.getY(i), colors.getZ(i));
      }
      this.ps[w] = p;
      this.mesh.setMatrixAt(w, this.m);
      w++;
    }
    this.ps.length = w;
    this.mesh.count = w;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (colors) colors.needsUpdate = true;
  }

  clear(): void {
    this.free.push(...this.ps);
    this.ps.length = 0;
    this.mesh.count = 0;
  }
}

const EUL = new Euler();

interface Beam {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  w: number;
  life: number;
  max: number;
  color: Color;
}

interface Ring {
  x: number; y: number; z: number;
  r0: number;
  r1: number;
  life: number;
  max: number;
  color: Color;
}

interface Crater {
  x: number;
  z: number;
  r: number;
  life: number;
  max: number;
}

export class Effects {
  readonly puffs: ParticleMesh;
  readonly sparkles: ParticleMesh;
  readonly confetti: ParticleMesh;
  private beamMesh: InstancedMesh;
  private beams: Beam[] = [];
  private ringMesh: InstancedMesh;
  private rings: Ring[] = [];
  private craterMesh: InstancedMesh;
  private craters: Crater[] = [];
  private m = new Matrix4();
  private q = new Quaternion();
  private v = new Vector3();
  private v2 = new Vector3();
  private s = new Vector3();
  private up = new Vector3(0, 1, 0);

  constructor(scene: Scene) {
    const toon = new MeshToonMaterial({ color: 0xffffff, gradientMap: toonGradient() });
    this.puffs = new ParticleMesh(scene, unitGeometries().sphere, toon, 1200);
    const glow = new MeshBasicMaterial({ color: 0xffffff, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
    this.sparkles = new ParticleMesh(scene, new OctahedronGeometry(0.5, 0), glow, 700);
    const paper = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide });
    this.confetti = new ParticleMesh(scene, new PlaneGeometry(0.5, 0.32), paper, 900);

    this.beamMesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 128);
    this.beamMesh.instanceColor = new InstancedBufferAttribute(new Float32Array(128 * 3).fill(1), 3);
    this.beamMesh.frustumCulled = false;
    this.beamMesh.count = 0;
    this.beamMesh.renderOrder = 4;
    scene.add(this.beamMesh);

    const ringMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
    this.ringMesh = new InstancedMesh(new TorusGeometry(1, 0.08, 6, 32), ringMat, 32);
    this.ringMesh.instanceColor = new InstancedBufferAttribute(new Float32Array(32 * 3).fill(1), 3);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.count = 0;
    scene.add(this.ringMesh);

    const craterMat = new MeshBasicMaterial({ color: 0x6b4f8a, transparent: true, opacity: 0.55, depthWrite: false });
    this.craterMesh = new InstancedMesh(new CircleGeometry(1, 16), craterMat, 40);
    this.craterMesh.frustumCulled = false;
    this.craterMesh.count = 0;
    scene.add(this.craterMesh);
  }

  setBudget(total: number): void {
    this.puffs.limit = Math.floor(total * 0.45);
    this.confetti.limit = Math.floor(total * 0.35);
    this.sparkles.limit = Math.floor(total * 0.2);
  }

  get particleCount(): number {
    return this.puffs.alive + this.sparkles.alive + this.confetti.alive;
  }

  /** 4–8 white spheres that grow and pop (0.5 s). */
  puff(x: number, y: number, z: number, scale = 1, n = 6, color: string = PALETTE.puff[0]): void {
    for (let i = 0; i < n; i++) {
      this.puffs.add(x + rand(-0.4, 0.4) * scale, y + rand(-0.2, 0.4) * scale, z + rand(-0.4, 0.4) * scale, rand(-1.6, 1.6) * scale, rand(0.6, 2.2) * scale, rand(-1.6, 1.6) * scale, rand(0.4, 0.6), 0.5 * scale, rand(1.1, 1.6) * scale, i % 2 ? PALETTE.puff[1] : color, 0, 2.5);
    }
  }

  confettiBurst(x: number, y: number, z: number, n = 24, power = 1): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(2, 6) * power;
      this.confetti.add(x, y, z, Math.cos(a) * sp, rand(4, 9) * power, Math.sin(a) * sp, rand(1, 1.4), 1, 0.8, pick(PALETTE.confetti), 9, 1.2, rand(4, 10), true);
    }
  }

  sparkle(x: number, y: number, z: number, n = 8, color: string = '#FFFFFF', spread = 1, size = 0.5): void {
    for (let i = 0; i < n; i++) {
      this.sparkles.add(x + rand(-spread, spread), y + rand(-spread * 0.5, spread), z + rand(-spread, spread), rand(-2, 2), rand(1, 4), rand(-2, 2), rand(0.35, 0.7), size, 0.05, color, 3, 1, 8);
    }
  }

  /** Orange heat-ray sparkles and a tiny white puff (never flames). */
  toastSparks(x: number, y: number, z: number): void {
    this.sparkle(x, y, z, 5, PALETTE.orange, 0.4, 0.35);
    this.puffs.add(x, y + 0.2, z, rand(-0.3, 0.3), 1.4, rand(-0.3, 0.3), 0.5, 0.25, 0.7, '#FFFFFF', 0, 2);
  }

  /** Stage 3 "barely standing": three yellow stars circling the top (cartoon dizzy stars). */
  dizzyStars(x: number, y: number, z: number, r: number, t: number): void {
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i * Math.PI * 2) / 3;
      const cx = Math.cos(a);
      const sz = Math.sin(a);
      // tangential velocity so each star drifts along the circle while it lives
      this.sparkles.add(x + cx * r, y + Math.sin(a * 2) * 0.15, z + sz * r, -sz * r * 4, 0.2, cx * r * 4, 0.45, 0.45, 0.2, PALETTE.bolts, 0, 0, 6);
    }
  }

  water(x: number, y: number, z: number, tx: number, ty: number, tz: number): void {
    const dx = tx - x;
    const dz = tz - z;
    const t = 0.8;
    for (let i = 0; i < 3; i++) {
      this.puffs.add(x, y, z, dx / t + rand(-0.6, 0.6), (ty - y) / t + 9.8 * 0.5 * t + rand(-0.5, 0.5), dz / t + rand(-0.6, 0.6), t, 0.35, 0.45, '#4FB8F0', 9.8, 0);
    }
  }

  beam(a: Vector3, b: Vector3, width: number, life: number, color: string | Color): void {
    if (this.beams.length >= 120) this.beams.shift();
    const c = typeof color === 'string' ? new Color(color) : color.clone();
    this.beams.push({ ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, w: width, life: 0, max: life, color: c });
  }

  /** A zigzag bolt between a and b. */
  bolt(a: Vector3, b: Vector3, width: number, life: number, color: string, zig = 0.6): void {
    const n = 7;
    let px = a.x;
    let py = a.y;
    let pz = a.z;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const off = i === n ? 0 : (i % 2 ? zig : -zig) * Math.min(1, k * 4);
      const x = a.x + (b.x - a.x) * k + off;
      const y = a.y + (b.y - a.y) * k + off * 0.5;
      const z = a.z + (b.z - a.z) * k - off;
      this.beam(this.v.set(px, py, pz), this.v2.set(x, y, z), width, life, color);
      px = x;
      py = y;
      pz = z;
    }
  }

  ring(x: number, y: number, z: number, r0: number, r1: number, life: number, color: string): void {
    if (this.rings.length >= 30) this.rings.shift();
    this.rings.push({ x, y, z, r0, r1, life: 0, max: life, color: new Color(color) });
  }

  crater(x: number, z: number, r: number, life = 5): void {
    if (this.craters.length >= 38) this.craters.shift();
    this.craters.push({ x, z, r, life: 0, max: life });
  }

  update(dt: number): void {
    this.puffs.update(dt);
    this.sparkles.update(dt);
    this.confetti.update(dt);

    let w = 0;
    for (const b of this.beams) {
      b.life += dt;
      if (b.life >= b.max) continue;
      const k = 1 - b.life / b.max;
      this.v.set(b.ax, b.ay, b.az);
      this.v2.set(b.bx, b.by, b.bz);
      const len = this.v.distanceTo(this.v2);
      this.s.set(b.w * k, b.w * k, len);
      this.q.setFromUnitVectors(Z_AXIS, this.v2.sub(this.v).normalize());
      this.v.set((b.ax + b.bx) / 2, (b.ay + b.by) / 2, (b.az + b.bz) / 2);
      this.m.compose(this.v, this.q, this.s);
      this.beamMesh.setMatrixAt(w, this.m);
      this.beamMesh.setColorAt(w, b.color);
      this.beams[w++] = b;
    }
    this.beams.length = w;
    this.beamMesh.count = w;
    this.beamMesh.instanceMatrix.needsUpdate = true;
    if (this.beamMesh.instanceColor) this.beamMesh.instanceColor.needsUpdate = true;

    w = 0;
    for (const r of this.rings) {
      r.life += dt;
      if (r.life >= r.max) continue;
      const k = r.life / r.max;
      const rad = r.r0 + (r.r1 - r.r0) * k;
      this.q.setFromAxisAngle(X_AXIS, Math.PI / 2);
      this.v.set(r.x, r.y, r.z);
      this.s.set(rad, rad, rad * (1 - k) + 0.2);
      this.m.compose(this.v, this.q, this.s);
      this.ringMesh.setMatrixAt(w, this.m);
      this.ringMesh.setColorAt(w, r.color);
      this.rings[w++] = r;
    }
    this.rings.length = w;
    this.ringMesh.count = w;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    w = 0;
    for (const c of this.craters) {
      c.life += dt;
      if (c.life >= c.max) continue;
      const k = c.life > c.max - 0.6 ? (c.max - c.life) / 0.6 : Math.min(1, c.life * 8);
      this.q.setFromAxisAngle(X_AXIS, -Math.PI / 2);
      this.v.set(c.x, 0.06, c.z);
      this.s.set(c.r * k, c.r * k, 1);
      this.m.compose(this.v, this.q, this.s);
      this.craterMesh.setMatrixAt(w, this.m);
      this.craters[w++] = c;
    }
    this.craters.length = w;
    this.craterMesh.count = w;
    this.craterMesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.puffs.clear();
    this.sparkles.clear();
    this.confetti.clear();
    this.beams.length = 0;
    this.rings.length = 0;
    this.craters.length = 0;
    this.beamMesh.count = 0;
    this.ringMesh.count = 0;
    this.craterMesh.count = 0;
  }
}

const Z_AXIS = new Vector3(0, 0, 1);
const X_AXIS = new Vector3(1, 0, 0);
