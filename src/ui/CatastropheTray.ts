// Catastrophe buttons with charge rings. Drag onto the city, or click then click the city (§3, §9.1).
import { CATASTROPHE_LIST, CATASTROPHES } from '../data/catastrophes';
import { LOCKED_VOICE } from '../data/uiExplain';
import { attachExplain, h, restartAnim, uiSound } from './dom';
import { CATASTROPHE_ICON, icon } from './icons';
import { progressRing, type ProgressRing } from './ProgressRing';

export interface TrayCallbacks {
  /** drag/arm started (returns false if not ready) */
  begin(id: string): boolean;
  /** pointer moved while dragging (client coords) */
  move(x: number, y: number): void;
  /** released at client coords; `onTray` = dropped back on the tray (cancel) */
  drop(x: number, y: number, onTray: boolean): void;
  /** clicked without dragging: arm for click-then-click, or cancel if already armed */
  toggleArm(id: string): void;
  /** hover explain: show (or stop) the ghost hand dragging this catastrophe onto the city */
  demo?(id: string, on: boolean): void;
}

const CIRC = 2 * Math.PI * 46;

export class CatastropheTray {
  readonly el = h('div', 'tray');
  private items = new Map<string, { wrap: HTMLDivElement; btn: HTMLButtonElement; ring: SVGCircleElement }>();
  private wiggleT = 0;
  /** the next locked catastrophe: a dark silhouette with a padlock and a progress ring (§9.1) */
  private locked: { wrap: HTMLDivElement; icon: HTMLDivElement; ring: ProgressRing; id: string | null };

  constructor(private readonly cb: TrayCallbacks) {
    const wrap = h('div', 'cat next-locked');
    const ic = h('div', 'silhouette');
    wrap.appendChild(ic);
    const ring = progressRing('lockring', '#FFD23F');
    const badge = h('div', 'lockbadge', icon('lock'));
    badge.appendChild(ring.el);
    wrap.appendChild(badge);
    wrap.style.display = 'none';
    attachExplain(wrap, () => ({ key: 'locked-cat', icon: 'gift', anim: 'bounce', voice: LOCKED_VOICE }));
    this.locked = { wrap, icon: ic, ring, id: null };
    this.el.appendChild(wrap);
  }

  /** Show the next locked catastrophe as a silhouette (or nothing when all are unlocked). */
  setNextLocked(id: string | null, fraction: number): void {
    const l = this.locked;
    if (id !== l.id) {
      l.id = id;
      l.wrap.style.display = id ? '' : 'none';
      if (id) l.icon.innerHTML = icon(CATASTROPHE_ICON[id] ?? 'star');
    }
    l.ring.set(fraction);
    // keep the silhouette last in the tray
    if (this.el.lastElementChild !== l.wrap) this.el.appendChild(l.wrap);
  }

  /** Show only unlocked catastrophes (hidden until their first unlock). */
  setUnlocked(ids: string[]): void {
    for (const c of CATASTROPHE_LIST) {
      const want = ids.includes(c.id);
      const has = this.items.has(c.id);
      if (want && !has) this.add(c.id);
      if (!want && has) {
        this.items.get(c.id)!.wrap.remove();
        this.items.delete(c.id);
      }
    }
  }

  private add(id: string): void {
    const wrap = h('div', 'cat');
    const btn = h('button', 'btn', icon(CATASTROPHE_ICON[id] ?? 'star'));
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.classList.add('charge');
    const ring = document.createElementNS(svgNS, 'circle');
    ring.setAttribute('cx', '50');
    ring.setAttribute('cy', '50');
    ring.setAttribute('r', '46');
    ring.setAttribute('stroke', CATASTROPHES[id as keyof typeof CATASTROPHES]?.color ?? '#FFD23F');
    ring.setAttribute('stroke-dasharray', `${CIRC}`);
    svg.appendChild(ring);
    wrap.appendChild(btn);
    wrap.appendChild(svg);
    // order like the catastrophe list
    const order = CATASTROPHE_LIST.map((c) => c.id);
    const after = [...this.items.keys()].filter((k) => order.indexOf(k as never) < order.indexOf(id as never));
    const before = [...this.items.entries()].find(([k]) => order.indexOf(k as never) > order.indexOf(id as never));
    if (before) this.el.insertBefore(wrap, before[1].wrap);
    else this.el.insertBefore(wrap, this.locked.wrap);
    void after;
    this.items.set(id, { wrap, btn, ring });
    restartAnim(btn, 'pop-in');

    let startX = 0;
    let startY = 0;
    let dragging = false;
    let down = false;
    btn.addEventListener('pointerenter', () => uiSound.hover());
    const def = CATASTROPHES[id as keyof typeof CATASTROPHES];
    attachExplain(btn, () => ({
      key: `cat-${id}`,
      icon: 'hand',
      anim: 'drag',
      ...(def ? { voice: `${def.name}!` } : {}),
      onShow: () => this.cb.demo?.(id, true),
      onHide: () => this.cb.demo?.(id, false),
    }));
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      down = true;
      dragging = false;
      startX = e.clientX;
      startY = e.clientY;
      btn.setPointerCapture(e.pointerId);
    });
    btn.addEventListener('pointermove', (e) => {
      if (!down) return;
      if (!dragging && Math.hypot(e.clientX - startX, e.clientY - startY) > 14) {
        dragging = this.cb.begin(id);
        if (!dragging) down = false;
      }
      if (dragging) this.cb.move(e.clientX, e.clientY);
    });
    const end = (e: PointerEvent): void => {
      if (!down) return;
      down = false;
      if (btn.hasPointerCapture(e.pointerId)) btn.releasePointerCapture(e.pointerId);
      if (dragging) {
        const r = this.el.getBoundingClientRect();
        const onTray = e.clientX >= r.left - 10 && e.clientX <= r.right + 10 && e.clientY >= r.top - 10 && e.clientY <= r.bottom + 10;
        this.cb.drop(e.clientX, e.clientY, onTray);
      } else {
        uiSound.click();
        this.cb.toggleArm(id);
      }
      dragging = false;
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
  }

  update(dt: number, charge: Record<string, number>, armed: string | null, active: boolean, hardWiggle: string | null): void {
    this.wiggleT += dt;
    const wiggleNow = this.wiggleT > 5;
    if (wiggleNow) this.wiggleT = 0;
    for (const [id, it] of this.items) {
      const c = Math.max(0, Math.min(1, charge[id] ?? 0));
      it.ring.setAttribute('stroke-dashoffset', `${CIRC * (1 - c)}`);
      const ready = c >= 1 && !active;
      it.btn.classList.toggle('ready', ready);
      it.btn.classList.toggle('charging', !ready);
      it.btn.classList.toggle('armed', armed === id);
      it.btn.classList.toggle('wiggle-hard', hardWiggle === id && ready);
      if (ready && wiggleNow && hardWiggle !== id) restartAnim(it.btn, 'wiggle');
    }
  }

  rect(id: string): DOMRect | null {
    return this.items.get(id)?.btn.getBoundingClientRect() ?? null;
  }

  pulse(id: string): void {
    const it = this.items.get(id);
    if (it) restartAnim(it.btn, 'pulse');
  }
}
