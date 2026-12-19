// Tiny DOM helpers for the HTML/CSS overlay.
import { HOVER_EXPLAIN_DELAY_S, HOVER_VOICE_ONCE } from '../data/tuning';
import { UI_EXPLAIN, type ExplainDef } from '../data/uiExplain';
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
export const uiSound = { click: (): void => {}, hover: (): void => {}, say: (_text: string): void => {} };

/** What a hover explain shows: a picture bubble, a voice line, and optional extra hooks (ghost-hand demo). */
export interface Explain extends ExplainDef {
  /** voice lines play once per session per key */
  key: string;
  onShow?: () => void;
  onHide?: () => void;
}

const spoken = new Set<string>();

/**
 * "What does this do?" (§9.1): after hovering for HOVER_EXPLAIN_DELAY_S, a small animated picture bubble pops
 * out of the element and a short voice line plays (once per session). Nothing to read.
 * `get` is asked at hover time, so locked/unlocked buttons can explain themselves differently.
 */
export function attachExplain(el: HTMLElement, get: () => Explain | null): void {
  let timer = 0;
  let bubble: HTMLDivElement | null = null;
  let shown: Explain | null = null;
  let watch = 0;
  const hide = (): void => {
    if (timer) clearTimeout(timer);
    if (watch) clearInterval(watch);
    timer = 0;
    watch = 0;
    bubble?.remove();
    bubble = null;
    shown?.onHide?.();
    shown = null;
  };
  el.addEventListener('pointerenter', () => {
    hide();
    timer = window.setTimeout(() => {
      timer = 0;
      const ex = get();
      if (!ex || !el.isConnected) return;
      shown = ex;
      const r = el.getBoundingClientRect();
      bubble = h('div', `explain anim-${ex.anim}`);
      bubble.appendChild(h('div', 'pic', icon(ex.icon)));
      const below = r.top < 150;
      bubble.classList.toggle('below', below);
      bubble.style.left = `${r.left + r.width / 2}px`;
      bubble.style.top = `${below ? r.bottom + 14 : r.top - 14}px`;
      (document.getElementById('ui') ?? document.body).appendChild(bubble);
      if (ex.voice && (!HOVER_VOICE_ONCE || !spoken.has(ex.key))) {
        spoken.add(ex.key);
        uiSound.say(ex.voice);
      }
      ex.onShow?.();
      // the element may vanish while hovered (screen change): take the bubble with it
      watch = window.setInterval(() => {
        if (!el.isConnected) hide();
      }, 250);
    }, HOVER_EXPLAIN_DELAY_S * 1000);
  });
  el.addEventListener('pointerleave', hide);
  el.addEventListener('pointerdown', hide);
}

/** The explain entry for a key in UI_EXPLAIN. */
export function explainFor(key: string): Explain | null {
  const d = UI_EXPLAIN[key];
  return d ? { key, ...d } : null;
}

/** A big chunky icon button. Every button has a hover bounce and a click sound, and can explain itself on hover. */
export function button(iconName: string, onClick: () => void, cls = '', label = '', explain?: string): HTMLButtonElement {
  const b = h('button', `btn ${cls}`.trim(), icon(iconName));
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('pointerenter', () => uiSound.hover());
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    uiSound.click();
    onClick();
  });
  if (explain) attachExplain(b, () => explainFor(explain));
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
