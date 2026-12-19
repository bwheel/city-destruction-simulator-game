// Tiny DOM helpers for the HTML/CSS overlay.
import { icon } from './icons';

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html) el.innerHTML = html;
  return el;
}

export function ico(name: string, cls = 'ico'): HTMLDivElement {
  return h('div', cls, icon(name));
}

/** Global UI sound hooks (set by the game once audio exists). */
export const uiSound = { click: (): void => {}, hover: (): void => {} };

/** A big chunky icon button. Every button has a hover bounce and a click sound. */
export function button(iconName: string, onClick: () => void, cls = '', label = ''): HTMLButtonElement {
  const b = h('button', `btn ${cls}`.trim(), icon(iconName));
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('pointerenter', () => uiSound.hover());
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    uiSound.click();
    onClick();
  });
  return b;
}

export function restartAnim(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
