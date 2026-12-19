// Three big weapon buttons, ringed in material colours, with material swatches (+ basic-toy checker), power stars (§9.1),
// a progress ring on the padlock of locked weapons, and a hover explain (the material it beats + its name).
import { FAMILY_ORDER, type Family } from '../data/materials';
import { LOCKED_VOICE } from '../data/uiExplain';
import { attachExplain, button, h, ico, restartAnim } from './dom';
import { FAMILY_ICON, MATERIAL_ICON, icon } from './icons';
import { progressRing, type ProgressRing } from './ProgressRing';

export interface WeaponBarState {
  selected: Family;
  /** 0 = locked, 1–3 = tier */
  tiers: Record<Family, number>;
  /** best unlocked weapon's name per family (spoken on hover) */
  names: Record<Family, string | null>;
  /** locked families: 0–1 progress toward their unlock */
  lockProgress: Record<Family, number>;
}

export class WeaponBar {
  readonly el = h('div', 'weapons');
  private btns = new Map<Family, HTMLButtonElement>();
  private pips = new Map<Family, HTMLDivElement>();
  private rings = new Map<Family, ProgressRing>();
  private tierShown = new Map<Family, number>();
  private state: WeaponBarState | null = null;

  constructor(onSelect: (f: Family) => void) {
    for (const f of FAMILY_ORDER) {
      const wrap = h('div', 'weapon');
      const b = button(FAMILY_ICON[f]!, () => {
        if ((this.state?.tiers[f] ?? 0) > 0) onSelect(f);
      }, `ring-${f}`, f);
      const lock = h('div', 'lockbadge', icon('lock'));
      const ring = progressRing('lockring', '#FFD23F');
      lock.appendChild(ring.el);
      b.appendChild(lock);
      const pips = h('div', 'pips');
      b.appendChild(pips);
      attachExplain(b, () => {
        const st = this.state;
        if (!st) return null;
        if (st.tiers[f] === 0) return { key: `locked-${f}`, icon: 'gift', anim: 'bounce', voice: LOCKED_VOICE };
        return { key: `weapon-${f}-${st.tiers[f]}`, icon: MATERIAL_ICON[f]!, anim: 'pop-apart', ...(st.names[f] ? { voice: `${st.names[f]}!` } : {}) };
      });
      wrap.appendChild(b);
      // the family's own material, plus a small checker block: "this one breaks basic toys too" (§4.1)
      const sw = h('div', 'swatches');
      sw.appendChild(ico(MATERIAL_ICON[f]!, 'swatch'));
      sw.appendChild(ico('basic', 'swatch mini'));
      wrap.appendChild(sw);
      this.el.appendChild(wrap);
      this.btns.set(f, b);
      this.pips.set(f, pips);
      this.rings.set(f, ring);
    }
  }

  update(st: WeaponBarState): void {
    this.state = st;
    for (const f of FAMILY_ORDER) {
      const b = this.btns.get(f)!;
      const tier = st.tiers[f];
      b.classList.toggle('locked', tier === 0);
      b.classList.toggle('selected', f === st.selected && tier > 0);
      if (tier === 0) this.rings.get(f)!.set(st.lockProgress[f]);
      // power stars: 1–3 little stars that bounce when a new tier lands
      const pips = this.pips.get(f)!;
      const prev = this.tierShown.get(f) ?? tier;
      if (pips.childElementCount !== tier) pips.innerHTML = Array.from({ length: tier }, () => `<i>${icon('star')}</i>`).join('');
      if (tier > prev) restartAnim(pips, 'bounce');
      this.tierShown.set(f, tier);
    }
  }

  pulse(f: Family): void {
    const b = this.btns.get(f);
    if (b) restartAnim(b, 'pulse');
  }

  popIn(f: Family): void {
    const b = this.btns.get(f);
    if (b) restartAnim(b, 'pop-in');
  }

  rect(f: Family): DOMRect | null {
    return this.btns.get(f)?.getBoundingClientRect() ?? null;
  }
}
