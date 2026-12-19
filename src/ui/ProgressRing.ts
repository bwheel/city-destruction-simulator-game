// A round progress ring (SVG) for "how close is the next toy" (§9.1): padlocks, the Next Toy badge, results.
const NS = 'http://www.w3.org/2000/svg';
const R = 44;
const C = 2 * Math.PI * R;

export interface ProgressRing {
  el: SVGSVGElement;
  /** 0–1 */
  set(fraction: number): void;
}

export function progressRing(cls: string, color: string): ProgressRing {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', '0 0 100 100');
  el.classList.add('pring', ...cls.split(' ').filter(Boolean));
  const track = document.createElementNS(NS, 'circle');
  const fill = document.createElementNS(NS, 'circle');
  for (const c of [track, fill]) {
    c.setAttribute('cx', '50');
    c.setAttribute('cy', '50');
    c.setAttribute('r', `${R}`);
  }
  track.classList.add('track');
  fill.classList.add('fill');
  fill.setAttribute('stroke', color);
  fill.setAttribute('stroke-dasharray', `${C}`);
  fill.setAttribute('stroke-dashoffset', `${C}`);
  el.appendChild(track);
  el.appendChild(fill);
  let shown = -1;
  return {
    el,
    set(fraction: number): void {
      const f = Math.round(Math.max(0, Math.min(1, fraction)) * 200) / 200;
      if (f === shown) return;
      shown = f;
      fill.setAttribute('stroke-dashoffset', `${C * (1 - f)}`);
    },
  };
}
