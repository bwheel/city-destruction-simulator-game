// Three big weapon buttons, ringed in material colours, with material swatches (+ basic-toy checker) and tier pips (§9.1).
import { FAMILY_ORDER, type Family } from '../data/materials';
import { button, h, ico, restartAnim } from './dom';
import { FAMILY_ICON, MATERIAL_ICON, icon } from './icons';

export class WeaponBar {
  readonly el = h('div', 'weapons');
  private btns = new Map<Family, HTMLButtonElement>();
  private pips = new Map<Family, HTMLDivElement>();

  constructor(onSelect: (f: Family) => void) {
    for (const f of FAMILY_ORDER) {
      const wrap = h('div', 'weapon');
      const b = button(FAMILY_ICON[f]!, () => onSelect(f), `ring-${f}`, f);
      const lock = h('div', 'lockbadge', icon('lock'));
      b.appendChild(lock);
      const pips = h('div', 'pips');
      b.appendChild(pips);
      wrap.appendChild(b);
      // the family's own material, plus a small checker block: "this one breaks basic toys too" (§4.1)
      const sw = h('div', 'swatches');
      sw.appendChild(ico(MATERIAL_ICON[f]!, 'swatch'));
      sw.appendChild(ico('basic', 'swatch mini'));
      wrap.appendChild(sw);
      this.el.appendChild(wrap);
      this.btns.set(f, b);
      this.pips.set(f, pips);
    }
  }

  update(selected: Family, tiers: Record<Family, number>): void {
    for (const f of FAMILY_ORDER) {
      const b = this.btns.get(f)!;
      const tier = tiers[f];
      b.classList.toggle('locked', tier === 0);
      b.classList.toggle('selected', f === selected && tier > 0);
      const pips = this.pips.get(f)!;
      if (pips.childElementCount !== tier) pips.innerHTML = '<i></i>'.repeat(tier);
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
