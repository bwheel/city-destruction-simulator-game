// Custom crosshair that changes state over objects: ✅ glow / 🔄 right weapon / 🔒 / 🛡 (§2, §9.1).
import type { CursorState } from '../logic/damage';
import { FAMILY_COLOR, type Family } from '../data/materials';
import { h } from './dom';
import { icon } from './icons';

const SKIN_ICON: Record<string, string> = { crosshair: 'crosshair', 'crane-hook': 'hook', ufo: 'ufo', 'dino-claw': 'claw' };

export class Cursor {
  readonly el = h('div', 'cursor');
  private base = h('div', 'base');
  private badge = h('div', 'badge');
  private state: string = '';
  private badgeKey = '';
  private skin = '';
  visible = true;

  constructor() {
    this.el.appendChild(this.base);
    this.el.appendChild(this.badge);
    this.setSkin('crosshair');
  }

  setSkin(skin: string): void {
    if (skin === this.skin) return;
    this.skin = skin;
    this.base.innerHTML = icon(SKIN_ICON[skin] ?? 'crosshair');
  }

  move(x: number, y: number): void {
    this.el.style.transform = `translate(${x}px, ${y}px)`;
  }

  show(v: boolean): void {
    if (v === this.visible) return;
    this.visible = v;
    this.el.style.display = v ? 'block' : 'none';
  }

  set(state: CursorState | 'placing', family: Family, correct: Family | null): void {
    const key = `${state}:${family}:${correct ?? ''}`;
    if (key === this.state) return;
    this.state = key;
    this.el.className = `cursor ${state}`;
    this.el.style.setProperty('--glow', FAMILY_COLOR[family]);
    let b = '';
    if (state === 'swap' && correct) b = correct;
    else if (state === 'locked') b = 'lock';
    else if (state === 'protected') b = 'shield';
    if (b !== this.badgeKey) {
      this.badgeKey = b;
      this.badge.innerHTML = b ? icon(b) : '';
    }
  }
}
