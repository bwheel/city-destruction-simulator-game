// Auto quality (§11.6): start medium; drop a level after 3 s above 18 ms, raise after 15 s below 12 ms.
import { PERF_DOWN_HOLD_S, PERF_DOWN_MS, PERF_UP_HOLD_S, PERF_UP_MS } from '../data/tuning';
import type { QualityLevel } from '../render/Renderer';

const ORDER: QualityLevel[] = ['low', 'medium', 'high'];

export class PerfGovernor {
  enabled = true;
  level: QualityLevel = 'medium';
  private slowFor = 0;
  private fastFor = 0;
  private avg = 16;
  /** cap for software renderers */
  maxLevel: QualityLevel = 'high';

  constructor(private readonly apply: (q: QualityLevel) => void) {}

  reset(level: QualityLevel): void {
    this.level = level;
    this.slowFor = 0;
    this.fastFor = 0;
    this.apply(level);
  }

  /** `frameMs` is the CPU+GPU frame time measured between rAF callbacks. */
  sample(frameMs: number, dt: number): void {
    if (!this.enabled) return;
    this.avg += (Math.min(frameMs, 100) - this.avg) * 0.1;
    if (this.avg > PERF_DOWN_MS) {
      this.slowFor += dt;
      this.fastFor = 0;
    } else if (this.avg < PERF_UP_MS) {
      this.fastFor += dt;
      this.slowFor = 0;
    } else {
      this.slowFor = 0;
      this.fastFor = 0;
    }
    const i = ORDER.indexOf(this.level);
    if (this.slowFor > PERF_DOWN_HOLD_S && i > 0) this.set(ORDER[i - 1]!);
    else if (this.fastFor > PERF_UP_HOLD_S && i < ORDER.indexOf(this.maxLevel)) this.set(ORDER[i + 1]!);
  }

  private set(q: QualityLevel): void {
    this.level = q;
    this.slowFor = 0;
    this.fastFor = 0;
    this.apply(q);
  }

  get averageMs(): number {
    return this.avg;
  }
}
