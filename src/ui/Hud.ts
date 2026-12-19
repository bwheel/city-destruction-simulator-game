// In-level HUD: score, combo, Boom Meter, weapons, catastrophe tray, camera buttons, pops and hints (§9.1).
import { MAX_POINT_POPS } from '../data/tuning';
import type { Family } from '../data/materials';
import { BoomMeter } from './BoomMeter';
import { CatastropheTray, type TrayCallbacks } from './CatastropheTray';
import { button, fmt, h, ico, restartAnim } from './dom';
import { icon } from './icons';
import { WeaponBar } from './WeaponBar';

export interface HudCallbacks {
  pause(): void;
  finish(): void;
  skip(): void;
  selectFamily(f: Family): void;
  rotate(dir: 1 | -1): void;
  zoom(dir: 1 | -1): void;
  home(): void;
  tray: TrayCallbacks;
}

interface Pop {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  t: number;
  alive: boolean;
}

export type Projector = (x: number, y: number, z: number) => { x: number; y: number; visible: boolean };

export class Hud {
  readonly el = h('div', 'hud');
  readonly meter = new BoomMeter();
  readonly weapons: WeaponBar;
  readonly tray: CatastropheTray;
  private scoreNum: HTMLDivElement;
  private scoreShown = 0;
  private scoreTarget = 0;
  private combo: HTMLDivElement;
  private comboHide = 0;
  private finishBtn: HTMLButtonElement;
  private skipBtn: HTMLButtonElement;
  private pauseBtn: HTMLButtonElement;
  private cameraEl: HTMLDivElement;
  private pops: Pop[] = [];
  private arrow: HTMLDivElement;
  private hand: HTMLDivElement;
  private arrowTarget: { x: number; y: number; z: number } | null = null;
  private handPath: { from: () => DOMRect | null; to: () => { x: number; y: number } | null; t: number } | null = null;

  constructor(private readonly cb: HudCallbacks, private readonly project: Projector) {
    const score = h('div', 'score');
    score.appendChild(ico('star'));
    this.scoreNum = h('div', 'num', '0');
    score.appendChild(this.scoreNum);
    this.el.appendChild(score);
    this.combo = h('div', 'combo', 'x2!');
    this.el.appendChild(this.combo);
    this.el.appendChild(this.meter.el);
    this.pauseBtn = button('pause', () => cb.pause(), 'pause-btn round', 'pause');
    this.el.appendChild(this.pauseBtn);
    this.finishBtn = button('flag', () => cb.finish(), 'finish-btn', 'finish');
    this.finishBtn.style.display = 'none';
    this.el.appendChild(this.finishBtn);
    this.skipBtn = button('next', () => cb.skip(), 'skip-btn big green', 'skip');
    this.skipBtn.style.display = 'none';
    this.el.appendChild(this.skipBtn);

    this.weapons = new WeaponBar((f) => cb.selectFamily(f));
    this.el.appendChild(this.weapons.el);
    this.tray = new CatastropheTray(cb.tray);
    this.el.appendChild(this.tray.el);

    this.cameraEl = h('div', 'camera');
    this.cameraEl.appendChild(button('rotL', () => cb.rotate(-1), '', 'rotate left'));
    this.cameraEl.appendChild(button('rotR', () => cb.rotate(1), '', 'rotate right'));
    this.cameraEl.appendChild(h('div'));
    this.cameraEl.appendChild(button('plus', () => cb.zoom(1), '', 'zoom in'));
    this.cameraEl.appendChild(button('minus', () => cb.zoom(-1), '', 'zoom out'));
    this.cameraEl.appendChild(button('home', () => cb.home(), 'yellow', 'reset view'));
    this.el.appendChild(this.cameraEl);

    for (let i = 0; i < MAX_POINT_POPS; i++) {
      const el = h('div', 'pointpop');
      el.style.display = 'none';
      this.el.appendChild(el);
      this.pops.push({ el, x: 0, y: 0, z: 0, t: 0, alive: false });
    }
    this.arrow = h('div', 'hint-arrow', icon('arrowDown'));
    this.arrow.style.display = 'none';
    this.el.appendChild(this.arrow);
    this.hand = h('div', 'hint-hand', icon('hand'));
    this.hand.style.display = 'none';
    this.el.appendChild(this.hand);
  }

  private mode = '';

  setMode(mode: 'play' | 'bonus' | 'rescue' | 'intro'): void {
    if (mode === this.mode) return;
    this.mode = mode;
    const play = mode === 'play' || mode === 'bonus';
    this.finishBtn.style.display = mode === 'bonus' ? '' : 'none';
    if (mode === 'bonus') restartAnim(this.finishBtn, 'pop-in');
    this.weapons.el.style.display = play || mode === 'intro' ? '' : 'none';
    this.tray.el.style.display = play ? '' : 'none';
    this.cameraEl.style.display = mode === 'rescue' ? 'none' : '';
    this.pauseBtn.style.display = mode === 'rescue' ? 'none' : '';
    if (mode !== 'rescue') this.skipBtn.style.display = 'none';
  }

  showSkip(v: boolean): void {
    this.skipBtn.style.display = v ? '' : 'none';
    if (v) restartAnim(this.skipBtn, 'pop-in');
  }

  /** Hide everything but the score (first moments of the Level 1 tutorial). */
  minimal(v: boolean): void {
    for (const el of [this.meter.el, this.weapons.el, this.tray.el, this.cameraEl]) el.style.visibility = v ? 'hidden' : '';
  }

  setScore(score: number, instant = false): void {
    this.scoreTarget = score;
    if (instant) this.scoreShown = score;
  }

  showCombo(mult: number): void {
    if (mult <= 1) return;
    this.combo.textContent = `x${mult}!`;
    this.combo.classList.add('show');
    restartAnim(this.combo, 'bump');
    this.comboHide = 1.6;
  }

  pop(x: number, y: number, z: number, text: string, big = false): void {
    let p = this.pops.find((q) => !q.alive);
    if (!p) p = this.pops.reduce((a, b) => (a.t > b.t ? a : b));
    p.alive = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.t = 0;
    p.el.textContent = text;
    p.el.className = big ? 'pointpop big' : 'pointpop';
    p.el.style.display = 'block';
  }

  /** A little bubble with an icon popping out of an object (🔄 right weapon, 🔒, 🛡). */
  bubble(x: number, y: number, z: number, iconName: string): void {
    const s = this.project(x, y, z);
    if (!s.visible) return;
    const b = h('div', 'bubble', icon(iconName));
    b.style.left = `${s.x}px`;
    b.style.top = `${s.y}px`;
    this.el.appendChild(b);
    setTimeout(() => b.remove(), 1150);
  }

  pointArrowAt(target: { x: number; y: number; z: number } | null): void {
    this.arrowTarget = target;
    this.arrow.style.display = target ? 'block' : 'none';
  }

  /** Ghost hand that loops from one place to another (drag demo, tap demo). */
  ghostHand(from: (() => DOMRect | null) | null, to: (() => { x: number; y: number } | null) | null): void {
    this.handPath = from && to ? { from, to, t: 0 } : null;
    this.hand.style.display = this.handPath ? 'block' : 'none';
  }

  update(dt: number): void {
    // rolling score
    if (this.scoreShown !== this.scoreTarget) {
      const diff = this.scoreTarget - this.scoreShown;
      this.scoreShown += Math.sign(diff) * Math.max(1, Math.abs(diff) * Math.min(1, dt * 8));
      if (Math.abs(this.scoreTarget - this.scoreShown) < 1) this.scoreShown = this.scoreTarget;
      this.scoreNum.textContent = fmt(this.scoreShown);
    }
    if (this.comboHide > 0) {
      this.comboHide -= dt;
      if (this.comboHide <= 0) this.combo.classList.remove('show');
    }
    for (const p of this.pops) {
      if (!p.alive) continue;
      p.t += dt;
      if (p.t > 1.1) {
        p.alive = false;
        p.el.style.display = 'none';
        continue;
      }
      const s = this.project(p.x, p.y, p.z);
      const k = p.t / 1.1;
      p.el.style.transform = `translate(${s.x}px, ${s.y - 30 - k * 70}px) translate(-50%, -50%) scale(${k < 0.15 ? k / 0.15 : 1})`;
      p.el.style.opacity = `${k > 0.7 ? (1 - k) / 0.3 : 1}`;
    }
    if (this.arrowTarget) {
      const s = this.project(this.arrowTarget.x, this.arrowTarget.y, this.arrowTarget.z);
      this.arrow.style.transform = `translate(${s.x - 42}px, ${s.y - 110}px)`;
      this.arrow.style.display = s.visible ? 'block' : 'none';
    }
    if (this.handPath) {
      const a = this.handPath.from();
      const b = this.handPath.to();
      if (a && b) {
        this.handPath.t = (this.handPath.t + dt / 2.2) % 1;
        const t = this.handPath.t;
        const k = t < 0.15 ? 0 : t > 0.8 ? 1 : (t - 0.15) / 0.65;
        const e = k * k * (3 - 2 * k);
        const x0 = a.left + a.width / 2;
        const y0 = a.top + a.height / 2;
        const x = x0 + (b.x - x0) * e;
        const y = y0 + (b.y - y0) * e - Math.sin(e * Math.PI) * 80;
        const press = t < 0.15 || t > 0.8 ? 0.88 : 1;
        this.hand.style.transform = `translate(${x - 20}px, ${y - 10}px) scale(${press})`;
        this.hand.style.opacity = t > 0.92 ? '0' : '1';
      }
    }
  }

  banner(iconName: string): void {
    const b = h('div', 'banner');
    b.appendChild(ico('sparkle', 'stars'));
    b.appendChild(ico(iconName));
    b.appendChild(ico('sparkle', 'stars'));
    this.el.appendChild(b);
    setTimeout(() => b.remove(), 2300);
  }

  clearTransient(): void {
    for (const p of this.pops) {
      p.alive = false;
      p.el.style.display = 'none';
    }
    this.pointArrowAt(null);
    this.ghostHand(null, null);
    this.combo.classList.remove('show');
    this.el.querySelectorAll('.bubble, .banner').forEach((e) => e.remove());
  }
}
