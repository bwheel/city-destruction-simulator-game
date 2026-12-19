// Rescue and rebuild (§2, §6.5): sirens, water on smoke puffs, rubble vacuumed, blocks rebuilt with bloops, line-up and honk.
import { Matrix4, Vector3 } from 'three';
import type { CityLayout } from '../city/CityGenerator';
import type { CityObject } from '../city/CityObject';
import type { CityScene } from '../city/CityScene';
import { nearestOnRoads } from '../city/roadGraph';
import type { EventBus } from '../core/events';
import { clamp, easeOutCubic, lerp, rand } from '../core/math';
import { RESCUE_VEHICLES, type RescueVehicleId } from '../data/rescue';
import { RESCUE_MAX_S, RESCUE_SCALE, SIREN_HZ, YIELD_LEAD_S } from '../data/tuning';
import type { DebrisSystem } from '../physics/DebrisSystem';
import { Actor } from '../render/Actor';
import type { Effects } from '../render/effects/Effects';
import type { BatchSet } from '../render/InstancedBatch';

interface Crew {
  id: RescueVehicleId;
  actor: Actor;
  /** line-up slot along the road */
  x: number;
  z: number;
  sx: number;
  sz: number;
  delay: number;
  flies: boolean;
}

interface Smoke {
  x: number;
  z: number;
  t: number;
  done: boolean;
}

const DRIVE_IN_S = 3.5;
const REBUILD_START_S = 4;
const REBUILD_S = 8.5;
const LINEUP_S = REBUILD_START_S + REBUILD_S + 0.5;

export class RescueSequence {
  running = false;
  t = 0;
  private crew: Crew[] = [];
  private smoke: Smoke[] = [];
  private rebuild: CityObject[] = [];
  private partsTotal = 0;
  private partsDone = 0;
  private bloopStep = 0;
  private vacuumed = false;
  private honked = false;
  private robot: Actor | null = null;
  private rocket: CityObject | null = null;
  private rocketT = -1;
  private sirenT = 0;
  private dirX = 1;
  private dirZ = 0;
  private v = new Vector3();
  private m = new Matrix4();
  /** level 4 rocket launch, level 5 parade */
  finale = false;
  launchRocket = false;
  onDone: (() => void) | null = null;

  constructor(
    private readonly scene: CityScene,
    private readonly debris: DebrisSystem,
    private readonly fx: Effects,
    private readonly bus: EventBus,
    private readonly batches: BatchSet,
  ) {}

  /** Ground crew positions (debug overlap check); flyers are skipped. */
  forEachGroundCrew(fn: (x: number, z: number) => void): void {
    for (const c of this.crew) if (!c.flies) fn(c.actor.pos.x, c.actor.pos.z);
  }

  /** Line the crew up along the road nearest to the city centre. */
  start(layout: CityLayout, fleet: readonly string[], opts: { launchRocket: boolean; finale: boolean }): void {
    this.clear();
    this.running = true;
    this.t = 0;
    this.finale = opts.finale;
    this.launchRocket = opts.launchRocket;
    const b = layout.bounds;
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    const near = nearestOnRoads(layout.roads, cx, cz + 3);
    const e = near ? layout.roads.edges[near.edge] : undefined;
    let ax = cx;
    let az = cz;
    if (e && near) {
      const A = layout.roads.nodes[e.a]!;
      const B = layout.roads.nodes[e.b]!;
      const len = Math.hypot(B.x - A.x, B.z - A.z) || 1;
      this.dirX = (B.x - A.x) / len;
      this.dirZ = (B.z - A.z) / len;
      ax = near.x;
      az = near.z;
    }
    const owned = RESCUE_VEHICLES.filter((v) => fleet.includes(v.id));
    const spacing = 12;
    const count = owned.length;
    owned.forEach((def, i) => {
      const actor = new Actor(this.batches, def.id, 1);
      actor.scale = RESCUE_SCALE;
      actor.show();
      const off = (i - (count - 1) / 2) * spacing;
      const x = ax + this.dirX * off;
      const z = az + this.dirZ * off;
      // start far back along the same straight road
      const back = 70 + i * spacing;
      const crew: Crew = { id: def.id, actor, x, z, sx: x - this.dirX * back, sz: z - this.dirZ * back, delay: YIELD_LEAD_S + i * 0.25, flies: !!def.flies };
      actor.pos.set(crew.sx, crew.flies ? 14 : 0, crew.sz);
      actor.rotY = Math.atan2(this.dirX, this.dirZ);
      actor.sync();
      this.crew.push(crew);
    });
    // what needs rebuilding: every static object that is not intact
    this.rebuild = [];
    this.partsTotal = 0;
    for (const o of this.scene.objects) {
      if (o.moving) continue;
      if (o.state === 'intact' && o.hp === o.maxHp) continue;
      if (o.material === 'scenery') continue;
      this.rebuild.push(o);
      if (o.state === 'broken' || o.state === 'toppling') this.smoke.push({ x: o.pos.x + rand(-1, 1), z: o.pos.z + rand(-1, 1), t: rand(0, 1), done: false });
    }
    this.smoke = this.smoke.slice(0, 14);
    this.rebuild.sort((p, q) => Math.hypot(p.pos.x - ax, p.pos.z - az) - Math.hypot(q.pos.x - ax, q.pos.z - az));
    for (const o of this.rebuild) this.partsTotal += o.parts.length;
    this.partsDone = 0;
    this.bloopStep = 0;
    this.vacuumed = false;
    this.honked = false;
    this.rocket = this.launchRocket ? (this.scene.objects.find((o) => o.archetype === 'launch_rocket') ?? null) : null;
    this.rocketT = -1;
    this.bus.emit('rescueStarted', {});
    this.bus.emit('sound', { name: 'fireSiren' });
  }

  /** Jump straight to the finished city (skip button). */
  skip(): void {
    if (!this.running) return;
    this.finishRebuild();
    this.debris.despawnAll();
    this.end();
  }

  update(dt: number): void {
    if (!this.running) return;
    this.t += dt;
    const t = this.t;
    this.sirenT += dt;
    const sirenOn = Math.floor(this.sirenT * SIREN_HZ * 2) % 2 === 0;

    // drive in, then park; flyers hover
    for (const c of this.crew) {
      const k = clamp((t - c.delay) / DRIVE_IN_S, 0, 1);
      const e = easeOutCubic(k);
      const a = c.actor;
      a.pos.x = lerp(c.sx, c.x, e);
      a.pos.z = lerp(c.sz, c.z, e);
      a.pos.y = c.flies ? 12 + Math.sin(t * 2) * 0.5 : Math.abs(Math.sin(t * 12)) * 0.05 * (1 - k);
      // siren lights alternate (≤ 3 Hz)
      this.flashSirens(a, sirenOn);
      // job animations
      if (c.id === 'helicopter') {
        this.spin(a, 'rotor', 0, 1.6, 0, 'y', t * 22);
      } else if (c.id === 'crane-truck') {
        this.spin(a, 'boom', 0, 4.4, -2.4, 'x', -Math.max(0, Math.sin(t * 0.8)) * 0.4);
      } else if (c.id === 'space-rover') {
        this.spin(a, 'brush', 0, 0.5, 2.8, 'y', t * 10);
      } else if (c.id === 'fire-engine') {
        this.spin(a, 'ladder', 0, 2.6, -3, 'x', -clamp(t - 2, 0, 1) * 0.35);
      }
      a.sync();
    }
    if (Math.floor(t / 1.6) !== Math.floor((t - dt) / 1.6) && t < LINEUP_S) this.bus.emit('sound', { name: Math.floor(t / 1.6) % 2 ? 'policeSiren' : 'fireSiren' });

    // water on the smoke puffs (fire engine; helicopter drops water from above)
    const fire = this.crew.find((c) => c.id === 'fire-engine');
    const heli = this.crew.find((c) => c.id === 'helicopter');
    if (t > 1.5 && t < REBUILD_START_S + 3) {
      for (const s of this.smoke) {
        if (s.done) continue;
        s.t += dt;
        if (Math.random() < dt * 3) this.fx.puff(s.x, 0.8, s.z, 0.9, 2, '#B8C2CC');
      }
      const next = this.smoke.find((s) => !s.done);
      if (next && Math.random() < dt * 8) {
        const src = fire?.actor.partWorld(6, this.v) ?? this.v.set(next.x + 6, 3, next.z);
        this.fx.water(src.x, src.y + 0.5, src.z, next.x, 0.5, next.z);
        if (heli) this.fx.water(heli.actor.pos.x, heli.actor.pos.y - 1, heli.actor.pos.z, next.x + rand(-1, 1), 0.5, next.z + rand(-1, 1));
      }
      if (next && t > 2 + this.smoke.indexOf(next) * 0.25) {
        next.done = true;
        this.fx.sparkle(next.x, 1, next.z, 6, '#8EDCFF', 1, 0.5);
      }
    }
    // vacuum the rubble (tow truck / rover jobs)
    if (!this.vacuumed && t > REBUILD_START_S - 0.5) {
      this.vacuumed = true;
      this.debris.despawnAll();
    }
    // rebuild block by block with rising bloops
    if (t > REBUILD_START_S && this.partsDone < this.partsTotal) {
      const want = Math.min(this.partsTotal, Math.ceil(((t - REBUILD_START_S) / REBUILD_S) * this.partsTotal));
      this.revealTo(want);
    }
    // rocket launch (Space Port)
    if (this.rocket && this.rocketT < 0 && t > REBUILD_START_S + REBUILD_S) this.rocketT = 0;
    if (this.rocket && this.rocketT >= 0) this.updateRocket(dt);
    // line up, honk, helper bot transforms and waves
    if (!this.honked && t > LINEUP_S) {
      this.honked = true;
      this.bus.emit('sound', { name: 'carBeep' });
      this.bus.emit('rebuildBloop', { step: 99 });
      for (const c of this.crew) this.fx.confettiBurst(c.actor.pos.x, c.actor.pos.y + 3, c.actor.pos.z, 16, 1);
      const hb = this.crew.find((c) => c.id === 'helper-bot');
      if (hb) {
        this.robot = new Actor(this.batches, 'helper_bot_robot');
        this.robot.scale = RESCUE_SCALE;
        this.robot.pos.copy(hb.actor.pos);
        this.robot.rotY = hb.actor.rotY + Math.PI / 2;
        hb.actor.hide();
        this.robot.show();
        this.fx.sparkle(hb.actor.pos.x, 3, hb.actor.pos.z, 16, '#2EC4B6', 2, 0.6);
        this.bus.emit('sound', { name: 'transform' });
      }
    }
    if (this.robot) {
      this.spin(this.robot, 'wave', 1.7, 6.4, 0, 'z', Math.sin(t * 8) * 0.5);
      this.robot.sync();
    }
    if (this.finale && t > LINEUP_S && Math.random() < dt * 4) {
      const b = this.crew[0]?.actor.pos ?? this.v.set(0, 0, 0);
      this.fx.confettiBurst(b.x + rand(-30, 30), rand(20, 35), b.z + rand(-30, 30), 40, 1.4);
    }
    const end = LINEUP_S + (this.rocket ? 3.5 : 2.5) + (this.finale ? 2 : 0);
    if (t >= Math.min(RESCUE_MAX_S, end)) this.end();
  }

  private revealTo(want: number): void {
    let count = 0;
    for (const o of this.rebuild) {
      const n = o.parts.length;
      if (count + n <= this.partsDone) {
        count += n;
        continue;
      }
      // start this object if needed
      let obj = o;
      if (o.reveal === Infinity || o.state !== 'intact' || o.hp !== o.maxHp) {
        obj = this.respawn(o);
        obj.reveal = 0;
      }
      const target = Math.min(n, want - count);
      if (target <= 0) return;
      if (target > obj.reveal) {
        obj.reveal = target;
        this.scene.wake(obj);
        this.scene.sync(obj);
        this.partsDone = count + target;
        if (target === n) {
          obj.reveal = Infinity;
          const c = obj.center(this.v);
          this.fx.sparkle(c.x, c.y + 1, c.z, 6, '#FFD23F', obj.radius * 0.6, 0.5);
          this.bus.emit('rebuildBloop', { step: this.bloopStep++ });
        }
      }
      if (target < n) return;
      count += n;
      if (count >= want) return;
    }
  }

  /** Replace a damaged object with a fresh copy (keeps the id). */
  private respawn(o: CityObject): CityObject {
    this.scene.releaseSlots(o);
    this.scene.removeBody(o);
    const fresh = this.scene.spawn(o.placed, o);
    fresh.reveal = 0;
    this.scene.sync(fresh);
    const idx = this.rebuild.indexOf(o);
    if (idx >= 0) this.rebuild[idx] = fresh;
    return fresh;
  }

  private finishRebuild(): void {
    for (let i = 0; i < this.rebuild.length; i++) {
      let o = this.rebuild[i]!;
      if (o.state !== 'intact' || o.hp !== o.maxHp || o.reveal !== Infinity) {
        if (o.reveal === Infinity) o = this.respawn(o);
        o.reveal = Infinity;
        this.scene.sync(o);
      }
    }
    this.partsDone = this.partsTotal;
  }

  private updateRocket(dt: number): void {
    const r = this.rocket!;
    // the rocket was rebuilt above, so fetch the live instance
    const live = this.scene.objects[r.id]!;
    this.rocketT += dt;
    const k = this.rocketT;
    if (!live.tagX) live.tagX = new Map();
    const rise = k < 0.6 ? Math.sin(k * 40) * 0.05 : (k - 0.6) ** 2 * 14;
    live.tagX.set('rocket', this.m.clone().makeTranslation(0, rise, 0));
    this.scene.wake(live);
    if (k > 0.3) this.fx.puff(live.pos.x + rand(-2, 2), 0.8 + Math.max(0, rise - 1), live.pos.z + rand(-2, 2), 1.4, 2, '#FFFFFF');
    if (k > 0.6 && Math.random() < dt * 30) this.fx.sparkle(live.pos.x, rise + 1, live.pos.z, 2, '#FFD23F', 0.8, 0.6);
    if (Math.abs(k - 0.6) < dt) {
      this.bus.emit('sound', { name: 'whoosh' });
      this.bus.emit('shake', { strength: 0.3 });
    }
  }

  private flashSirens(a: Actor, on: boolean): void {
    a.parts.forEach((p, i) => {
      if (p.tag === 'sirenA') a.setPartColor(i, on ? null : '#33384A');
      else if (p.tag === 'sirenB') a.setPartColor(i, on ? '#33384A' : null);
    });
  }

  private spin(a: Actor, tag: string, px: number, py: number, pz: number, axis: 'x' | 'y' | 'z', angle: number): void {
    let m = a.tagX.get(tag);
    if (!m) {
      m = new Matrix4();
      a.tagX.set(tag, m);
    }
    const r = axis === 'x' ? this.m.makeRotationX(angle) : axis === 'y' ? this.m.makeRotationY(angle) : this.m.makeRotationZ(angle);
    m.makeTranslation(px, py, pz).multiply(r).multiply(TMPM.makeTranslation(-px, -py, -pz));
  }

  private end(): void {
    if (!this.running) return;
    this.running = false;
    this.bus.emit('sound', { name: 'goodAsNew' });
    const cb = this.onDone;
    this.onDone = null;
    cb?.();
  }

  clear(): void {
    for (const c of this.crew) c.actor.hide();
    this.crew = [];
    this.robot?.hide();
    this.robot = null;
    this.smoke = [];
    this.rebuild = [];
    this.running = false;
  }
}

const TMPM = new Matrix4();
