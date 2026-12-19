// Weapons (§4.3): heat ray (hitscan), bolt (piercing ray casts), foam rockets (projectiles + splash).
import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshToonMaterial,
  type PerspectiveCamera,
  Raycaster,
  Vector2,
  Vector3,
  BoxGeometry,
  SphereGeometry,
} from 'three';
import type { CityScene } from '../city/CityScene';
import type { EventBus } from '../core/events';
import { rand } from '../core/math';
import { FAMILY_COLOR, type Family } from '../data/materials';
import { LASER_BEAM_S, BOLT_BEAM_S, MAX_ROCKETS_IN_FLIGHT, ROCKET_FLIGHT_S } from '../data/tuning';
import type { WeaponDef } from '../data/weapons';
import type { PhysicsWorld, RayHit } from '../physics/PhysicsWorld';
import type { Effects } from '../render/effects/Effects';
import { toonGradient } from '../render/materials';
import { PALETTE } from '../render/palette';
import type { DamageSystem } from './DamageSystem';

interface Rocket {
  mesh: Group;
  from: Vector3;
  to: Vector3;
  t: number;
  dur: number;
  delay: number;
  weapon: WeaponDef;
  primary: number;
  spin: number;
  active: boolean;
  trailT: number;
}

const RAINBOW = ['#E63946', '#FF8C1A', '#FFD23F', '#4ADE80', '#60A5FA', '#A78BFA'];

function toon(color: string): MeshToonMaterial {
  return new MeshToonMaterial({ color, gradientMap: toonGradient() });
}

export class WeaponSystem {
  weapon: WeaponDef | null = null;
  family: Family = 'laser';
  private cooldown = 0;
  private rockets: Rocket[] = [];
  readonly gun = new Group();
  private guns: Record<Family, Group>;
  private muzzle = new Vector3();
  private ray = new Raycaster();
  private ndc = new Vector2();
  readonly aimOrigin = new Vector3();
  readonly aimDir = new Vector3();
  /** what the cursor is over this frame */
  hover: RayHit | null = null;
  rocketSkin: 'default' | 'dino' = 'default';
  laserSkin: 'default' | 'star' = 'default';
  private hitSet = new Set<number>();
  private alongRay = new Map<number, number>();
  private tmp = new Vector3();
  private tmp2 = new Vector3();
  private recoil = 0;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly physics: PhysicsWorld,
    private readonly damage: DamageSystem,
    private readonly fx: Effects,
    private readonly scene: CityScene,
    private readonly bus: EventBus,
  ) {
    this.guns = { laser: this.buildRayGun(), rail: this.buildBoltBlaster(), rocket: this.buildLauncher() };
    for (const g of Object.values(this.guns)) {
      g.visible = false;
      this.gun.add(g);
    }
    this.gun.position.set(0.95, -0.62, -2.6);
    this.gun.scale.setScalar(0.16);
    camera.add(this.gun);
    for (let i = 0; i < MAX_ROCKETS_IN_FLIGHT; i++) this.rockets.push(this.makeRocket());
  }

  private buildRayGun(): Group {
    const g = new Group();
    const body = new Mesh(new CylinderGeometry(0.35, 0.45, 1.6, 10), toon(PALETTE.orange));
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const tip = new Mesh(new SphereGeometry(0.32, 10, 8), toon(PALETTE.accents[1]));
    tip.position.z = -0.9;
    g.add(tip);
    for (const z of [-0.3, 0.1]) {
      const ring = new Mesh(new CylinderGeometry(0.5, 0.5, 0.12, 12), toon(PALETTE.accents[0]));
      ring.rotation.x = Math.PI / 2;
      ring.position.z = z;
      g.add(ring);
    }
    const grip = new Mesh(new BoxGeometry(0.35, 0.9, 0.4), toon(PALETTE.wood[1]));
    grip.position.set(0, -0.55, 0.45);
    grip.rotation.x = 0.3;
    g.add(grip);
    return g;
  }

  private buildBoltBlaster(): Group {
    const g = new Group();
    const body = new Mesh(new BoxGeometry(0.7, 0.6, 1.8), toon(PALETTE.glass[2]));
    g.add(body);
    for (const x of [-0.18, 0.18]) {
      const prong = new Mesh(new BoxGeometry(0.12, 0.12, 0.8), toon(PALETTE.accents[1]));
      prong.position.set(x, 0, -1.2);
      g.add(prong);
    }
    const coil = new Mesh(new CylinderGeometry(0.42, 0.42, 0.5, 10), toon(PALETTE.glass[1]));
    coil.rotation.x = Math.PI / 2;
    coil.position.z = 0.2;
    g.add(coil);
    const grip = new Mesh(new BoxGeometry(0.35, 0.9, 0.4), toon(PALETTE.uiInk));
    grip.position.set(0, -0.6, 0.5);
    grip.rotation.x = 0.3;
    g.add(grip);
    return g;
  }

  private buildLauncher(): Group {
    const g = new Group();
    const tube = new Mesh(new CylinderGeometry(0.45, 0.45, 2.2, 12), toon(PALETTE.metal[0]));
    tube.rotation.x = Math.PI / 2;
    g.add(tube);
    for (const z of [-0.8, 0.8]) {
      const band = new Mesh(new CylinderGeometry(0.5, 0.5, 0.2, 12), toon(PALETTE.accents[1]));
      band.rotation.x = Math.PI / 2;
      band.position.z = z;
      g.add(band);
    }
    const grip = new Mesh(new BoxGeometry(0.35, 0.8, 0.4), toon(PALETTE.uiInk));
    grip.position.set(0, -0.55, 0.3);
    g.add(grip);
    return g;
  }

  private makeRocket(): Rocket {
    const mesh = new Group();
    const body = new Mesh(new CylinderGeometry(0.28, 0.28, 1.2, 10), toon(PALETTE.metal[2]));
    body.rotation.x = Math.PI / 2;
    body.name = 'body';
    mesh.add(body);
    const nose = new Mesh(new ConeGeometry(0.28, 0.5, 10), toon(PALETTE.accents[0]));
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -0.85;
    nose.name = 'nose';
    mesh.add(nose);
    for (let i = 0; i < 4; i++) {
      const fin = new Mesh(new BoxGeometry(0.06, 0.45, 0.4), toon(PALETTE.accents[1]));
      fin.position.set(Math.cos((i * Math.PI) / 2) * 0.3, Math.sin((i * Math.PI) / 2) * 0.3, 0.45);
      fin.rotation.z = (i * Math.PI) / 2;
      fin.name = 'fin';
      mesh.add(fin);
    }
    mesh.visible = false;
    return { mesh, from: new Vector3(), to: new Vector3(), t: 0, dur: ROCKET_FLIGHT_S, delay: 0, weapon: null as unknown as WeaponDef, primary: -1, spin: 0, active: false, trailT: 0 };
  }

  /** Rockets live in the scene (not on the camera). */
  addToScene(add: (g: Group) => void): void {
    for (const r of this.rockets) add(r.mesh);
  }

  applySkins(rocketSkin: 'default' | 'dino', laserSkin: 'default' | 'star'): void {
    this.rocketSkin = rocketSkin;
    this.laserSkin = laserSkin;
    for (const r of this.rockets) {
      const dino = rocketSkin === 'dino';
      r.mesh.children.forEach((c) => {
        const m = (c as Mesh).material as MeshToonMaterial;
        if (c.name === 'body') m.color.set(dino ? PALETTE.lime : PALETTE.metal[2]);
        if (c.name === 'nose') m.color.set(dino ? '#65A30D' : PALETTE.accents[0]);
        if (c.name === 'fin') m.color.set(dino ? PALETTE.orange : PALETTE.accents[1]);
      });
    }
  }

  setWeapon(w: WeaponDef | null): void {
    this.weapon = w;
    if (w) this.family = w.family;
    for (const [f, g] of Object.entries(this.guns)) g.visible = !!w && f === this.family;
  }

  setGunVisible(v: boolean): void {
    this.gun.visible = v;
  }

  /** Cast the aim ray for this frame (hover, cursor state). */
  aim(ndcX: number, ndcY: number): RayHit | null {
    this.ndc.set(ndcX, ndcY);
    this.ray.setFromCamera(this.ndc, this.camera);
    this.aimOrigin.copy(this.ray.ray.origin);
    this.aimDir.copy(this.ray.ray.direction);
    this.hover = this.physics.castRay(this.aimOrigin, this.aimDir, 3000);
    return this.hover;
  }

  /** Ground point under the cursor (for zoom-to-cursor and placement). */
  groundPoint(out: Vector3): Vector3 | null {
    if (this.aimDir.y >= -0.001) return null;
    const t = -this.aimOrigin.y / this.aimDir.y;
    return out.copy(this.aimOrigin).addScaledVector(this.aimDir, t);
  }

  update(dt: number, firing: boolean, canFire: boolean): void {
    this.cooldown -= dt;
    // aim the toy gun at the cursor
    const target = this.hover ? this.tmp.set(this.hover.x, this.hover.y, this.hover.z) : this.tmp.copy(this.aimOrigin).addScaledVector(this.aimDir, 200);
    const g = this.guns[this.family];
    g.lookAt(target);
    this.recoil = Math.max(0, this.recoil - dt * 6);
    g.position.z = this.recoil * 0.6;
    if (firing && canFire && this.weapon && this.cooldown <= 0) {
      this.fire(this.weapon);
      this.cooldown = 1 / this.weapon.rate;
    }
    this.updateRockets(dt);
  }

  private muzzlePos(out: Vector3): Vector3 {
    const g = this.guns[this.family];
    g.updateWorldMatrix(true, false);
    return g.localToWorld(out.set(0, 0, -1.4));
  }

  private fire(w: WeaponDef): void {
    this.recoil = 1;
    this.bus.emit('weaponFired', { family: w.family, tier: w.tier });
    const hit = this.hover;
    const muzzle = this.muzzlePos(this.muzzle);
    const end = hit ? this.tmp2.set(hit.x, hit.y, hit.z) : this.tmp2.copy(this.aimOrigin).addScaledVector(this.aimDir, 250);
    if (w.family === 'laser') this.fireLaser(w, muzzle, end, hit);
    else if (w.family === 'rail') this.fireRail(w, muzzle, end, hit);
    else this.fireRockets(w, muzzle, end, hit);
  }

  private fireLaser(w: WeaponDef, from: Vector3, to: Vector3, hit: RayHit | null): void {
    const width = 0.18 + w.tier * 0.12;
    if (w.tier === 3) {
      RAINBOW.forEach((c, i) => {
        const off = (i - 2.5) * 0.12;
        this.fx.beam(this.tmp.copy(from).setY(from.y + off), to, width * 0.6, LASER_BEAM_S * 1.5, c);
      });
      this.fx.beam(from, to, width * 0.5, LASER_BEAM_S * 1.5, '#FFF7B0');
    } else {
      this.fx.beam(from, to, width, LASER_BEAM_S, w.tier === 2 ? '#FFB347' : FAMILY_COLOR.laser);
      this.fx.beam(from, to, width * 0.4, LASER_BEAM_S, '#FFF3C4');
    }
    if (this.laserSkin === 'star') {
      for (let i = 1; i <= 4; i++) {
        const p = this.tmp.copy(from).lerp(to, i / 5);
        this.fx.sparkle(p.x, p.y, p.z, 1, '#FFD23F', 0.1, 0.7);
      }
    }
    if (!hit) return;
    this.applyArea(w, to, w.radius, hit.objectId);
    if (hit.objectId < 0) this.fx.puff(to.x, to.y, to.z, 0.35, 2);
  }

  private fireRail(w: WeaponDef, from: Vector3, to: Vector3, hit: RayHit | null): void {
    const right = this.tmp.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const offsets: Array<[number, number]> = w.count === 2 ? [[-0.8, 0], [0.8, 0]] : w.tier === 3 ? [[0, 0], [-0.9, 0], [0.9, 0], [0, 0.9], [0, -0.9]] : [[0, 0]];
    const maxToi = hit ? hit.toi + 60 : 400;
    this.alongRay.clear();
    const o = new Vector3();
    for (const [dx, dy] of offsets) {
      o.copy(this.aimOrigin).addScaledVector(right, dx);
      o.y += dy;
      this.physics.objectsAlongRay(o, this.aimDir, maxToi, this.alongRay);
    }
    const ordered = [...this.alongRay.entries()].sort((a, b) => a[1] - b[1]).slice(0, w.pierce === Infinity ? 999 : w.pierce);
    // bolt visuals
    let endToi = hit ? hit.toi : 250;
    if (ordered.length) endToi = Math.max(endToi, ordered[ordered.length - 1]![1]);
    const end = new Vector3().copy(this.aimOrigin).addScaledVector(this.aimDir, endToi);
    if (w.count === 2) {
      for (const s of [-0.5, 0.5]) {
        const a = from.clone().addScaledVector(right, s);
        const b = end.clone().addScaledVector(right, s * 1.6);
        this.fx.bolt(a, b, 0.22, BOLT_BEAM_S, FAMILY_COLOR.rail, 0.7);
      }
    } else {
      this.fx.bolt(from, end, w.tier === 3 ? 0.55 : 0.25, BOLT_BEAM_S * (w.tier === 3 ? 1.6 : 1), w.tier === 3 ? '#7FD3FF' : FAMILY_COLOR.rail, w.tier === 3 ? 1.1 : 0.6);
      this.fx.beam(from, end, 0.08, BOLT_BEAM_S, '#FFFFFF');
    }
    this.fx.sparkle(end.x, end.y, end.z, 6, '#BDEBFF', 0.5, 0.6);
    this.fx.ring(end.x, end.y + 0.3, end.z, 0.3, 2.5, 0.3, '#8EDCFF');
    if (w.tier === 3) {
      for (let k = 1; k <= 3; k++) {
        const p = this.aimOrigin.clone().addScaledVector(this.aimDir, (endToi * k) / 3);
        this.fx.ring(p.x, p.y, p.z, 0.5, 4, 0.45, '#8EDCFF');
      }
    }
    ordered.forEach(([id], i) => {
      const obj = this.scene.objects[id];
      if (!obj) return;
      const at = obj.center(new Vector3());
      this.damage.hit(id, { kind: 'weapon', family: 'rail', power: w.power, damage: w.damage }, at, { family: 'rail', secondary: i > 0 });
    });
    if (hit && hit.objectId < 0 && ordered.length === 0) this.fx.puff(end.x, end.y, end.z, 0.4, 3, '#DFF4FF');
  }

  private fireRockets(w: WeaponDef, from: Vector3, to: Vector3, hit: RayHit | null): void {
    const n = w.count;
    for (let i = 0; i < n; i++) {
      const r = this.rockets.find((x) => !x.active);
      if (!r) return;
      r.active = true;
      r.weapon = w;
      r.primary = i === 0 && hit ? hit.objectId : -1;
      r.from.copy(from);
      r.to.copy(to);
      if (n > 1) {
        const a = (i / n) * Math.PI * 2;
        const rr = i === 0 ? 0 : rand(2, w.spread);
        r.to.x += Math.cos(a) * rr;
        r.to.z += Math.sin(a) * rr;
        r.to.y = Math.max(0, r.to.y - 0.5);
      }
      r.t = 0;
      r.delay = i * 0.06;
      r.dur = ROCKET_FLIGHT_S * (w.tier === 2 ? 1.1 : 1);
      r.spin = n > 1 ? 9 : 0;
      r.trailT = 0;
      r.mesh.scale.setScalar(w.tier === 2 ? 2 : w.tier === 3 ? 1.3 : 1.2);
      r.mesh.visible = false;
    }
  }

  private updateRockets(dt: number): void {
    for (const r of this.rockets) {
      if (!r.active) continue;
      if (r.delay > 0) {
        r.delay -= dt;
        continue;
      }
      r.mesh.visible = true;
      r.t += dt;
      const k = Math.min(1, r.t / r.dur);
      const p = this.tmp.copy(r.from).lerp(r.to, k);
      p.y += Math.sin(Math.PI * k) * (2 + r.from.distanceTo(r.to) * 0.06);
      if (r.spin) {
        p.x += Math.cos(r.t * r.spin) * (1 - k) * 1.2;
        p.z += Math.sin(r.t * r.spin) * (1 - k) * 1.2;
      }
      const prev = r.mesh.position.clone();
      r.mesh.position.copy(p);
      if (prev.distanceToSquared(p) > 1e-6) r.mesh.lookAt(prev.lerp(p, 2));
      r.trailT -= dt;
      if (r.trailT <= 0) {
        r.trailT = 0.03;
        this.fx.puffs.add(p.x, p.y, p.z, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.45, 0.35 * r.mesh.scale.x, 0.9 * r.mesh.scale.x, r.weapon.tier === 3 ? RAINBOW[Math.floor(Math.random() * 6)]! : '#FFFFFF', 0, 2);
      }
      if (k >= 1) this.boom(r);
    }
  }

  private boom(r: Rocket): void {
    r.active = false;
    r.mesh.visible = false;
    const w = r.weapon;
    const at = r.to;
    const big = w.tier >= 2;
    this.fx.puff(at.x, at.y + 0.3, at.z, big ? 1.6 : 1.1, big ? 10 : 7, '#E8EDF2');
    this.fx.sparkle(at.x, at.y + 0.5, at.z, 6, '#DDE3EA', 1, 0.5);
    if (w.tier === 3) this.fx.confettiBurst(at.x, at.y + 0.5, at.z, 12, 0.8);
    this.fx.ring(at.x, 0.2, at.z, 0.5, w.radius, 0.35, '#FFFFFF');
    this.bus.emit('rocketBoom', { at: { x: at.x, y: at.y, z: at.z }, tier: w.tier });
    if (w.tier >= 2) this.bus.emit('shake', { strength: 0.12 });
    this.applyArea(w, at, w.radius, r.primary);
  }

  /** Damage every object in a sphere; only the primary target gets mismatch/padlock feedback. */
  private applyArea(w: WeaponDef, at: Vector3, radius: number, primary: number): void {
    this.hitSet.clear();
    this.physics.objectsInSphere(at.x, Math.max(at.y, 0.5), at.z, radius, this.hitSet);
    if (primary >= 0) this.hitSet.add(primary);
    for (const id of this.hitSet) {
      this.damage.hit(id, { kind: 'weapon', family: w.family, power: w.power, damage: w.damage }, at, { family: w.family, secondary: id !== primary });
    }
  }

  clearRockets(): void {
    for (const r of this.rockets) {
      r.active = false;
      r.mesh.visible = false;
    }
  }

  get rocketsInFlight(): number {
    return this.rockets.filter((r) => r.active).length;
  }
}
