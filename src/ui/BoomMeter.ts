// The Boom Meter: rainbow stripe fill, checkered flag, golden bonus ring (§9.1).
import { h, restartAnim } from './dom';
import { icon } from './icons';

const RING_C = 2 * Math.PI * 44;

export class BoomMeter {
  readonly el = h('div', 'meter');
  private fill: HTMLDivElement;
  private ring: SVGCircleElement;
  private ringSvg: SVGSVGElement;
  private shown = -1;

  constructor() {
    const bar = h('div', 'bar');
    this.fill = h('div', 'fill');
    bar.appendChild(this.fill);
    this.el.appendChild(bar);
    this.el.appendChild(h('div', 'flag', icon('flag')));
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

  rect(): DOMRect {
    return this.el.getBoundingClientRect();
  }
}
