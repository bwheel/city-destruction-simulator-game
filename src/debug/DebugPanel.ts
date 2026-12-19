// ?debug overlay: fps, bodies, rubble, draw calls, quality, renderer string (+ software-rendering warning) and cheats.
import { LEVEL_IDS } from '../data/levels';
import type { Game } from '../game/Game';

export class DebugPanel {
  private el = document.createElement('div');
  private info = document.createElement('div');
  private t = 0;

  constructor(private readonly game: Game) {
    this.el.className = 'debug';
    this.el.appendChild(this.info);
    const row = document.createElement('div');
    const btn = (label: string, fn: () => void): void => {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        fn();
      });
      row.appendChild(b);
    };
    btn('+1k', () => game.debugAddScore(1000));
    btn('+10k', () => game.debugAddScore(10000));
    btn('unlock all', () => game.debugUnlockAll());
    for (const id of LEVEL_IDS) btn(`L${LEVEL_IDS.indexOf(id) + 1}`, () => game.debugJump(id));
    this.el.appendChild(row);
    if (game.renderer.softwareRendering) this.el.classList.add('warn');
    document.body.appendChild(this.el);
    const tick = (): void => {
      this.t++;
      if (this.t % 15 === 0) this.render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private render(): void {
    const d = this.game.debugInfo;
    let s = Object.entries(d)
      .map(([k, v]) => `${k.padEnd(10)} ${String(v).slice(0, 34)}`)
      .join('\n');
    if (this.game.renderer.softwareRendering) s += '\n⚠ SOFTWARE RENDERING\n  (llvmpipe/swiftshader):\n  turn on GPU acceleration';
    this.info.textContent = s;
  }
}
