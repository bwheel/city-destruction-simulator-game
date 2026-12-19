// The Boom Meter: rainbow stripe fill, checkered flag, golden bonus ring (§9.1).
import { METER_GOAL_CUE_S } from '../data/tuning';
import { attachExplain, h, restartAnim } from './dom';
import { icon } from './icons';

const RING_C = 2 * Math.PI * 44;

export class BoomMeter {
  readonly el = h('div', 'meter');
  private fill: HTMLDivElement;
  private ring: SVGCircleElement;
  private ringSvg: SVGSVGElement;
  private shown = -1;
  private cueArrow: HTMLDivElement;

  constructor() {
    const bar = h('div', 'bar');
    this.fill = h('div', 'fill');
    bar.appendChild(this.fill);
    this.el.appendChild(bar);
    const flag = h('div', 'flag', icon('flag'));
    this.el.appendChild(flag);
    // "fill this to finish the level": hovering the flag explains it too
    attachExplain(flag, () => ({ key: 'meter', icon: 'flag', anim: 'wave', voice: 'Fill it up!' }));
    this.cueArrow = h('div', 'goal-arrow', icon('arrowDown'));
    this.el.appendChild(this.cueArrow);
    const ns = 'http://www.w3.org/2000/svg';
    this.ringSvg = document.createElementNS(ns, 'svg');
    this.ringSvg.setAttribute('viewBox', '0 0 100 100');
    this.ringSvg.classList.add('bonus-ring');
    this.ring = document.createElementNS(ns, 'circle');
    this.ring.setAttribute('cx', '50');
    this.ring.setAttribute('cy', '50');
    this.ring.setAttribute('r', '44');
    this.ring.setAttribute('stroke-dasharray', `${RING_C}`);
    this.ringSvg.appendChild(this.ring);
    this.ringSvg.style.display = 'none';
    this.el.appendChild(this.ringSvg);
  }

  set(fraction: number, full: boolean): void {
    const pct = Math.round(Math.min(1, fraction) * 1000) / 10;
    if (pct !== this.shown) {
      this.fill.style.width = `${Math.max(pct, pct > 0 ? 6 : 0)}%`;
      this.shown = pct;
    }
    this.el.classList.toggle('full', full);
  }

  /** Bonus time: a shrinking golden ring around the flag (no numbers). */
  bonus(fractionLeft: number | null): void {
    if (fractionLeft === null) {
      this.ringSvg.style.display = 'none';
      return;
    }
    this.ringSvg.style.display = 'block';
    this.ring.setAttribute('stroke-dashoffset', `${RING_C * (1 - fractionLeft)}`);
  }

  pulse(): void {
    restartAnim(this.el, 'pulse-meter');
  }

  /** Level start (every level): the flag waves and an arrow bounces at it: "fill this to finish". */
  goalCue(): void {
    restartAnim(this.el, 'goal-cue');
    this.el.style.setProperty('--cue-s', `${METER_GOAL_CUE_S}s`);
    setTimeout(() => this.el.classList.remove('goal-cue'), METER_GOAL_CUE_S * 1000);
  }

  /** A sparkle trail landed: the bar does a little gulp. */
  gulp(): void {
    restartAnim(this.el, 'gulp');
  }

  rect(): DOMRect {
    return this.el.getBoundingClientRect();
  }
}
