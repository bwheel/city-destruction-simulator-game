// rAF loop with a fixed-step accumulator. Falls into slow motion rather than spiralling.
import { PHYSICS_DT, PHYSICS_MAX_SUBSTEPS } from '../data/tuning';

export interface LoopCallbacks {
  /** fixed simulation step (dt = PHYSICS_DT × timeScale already applied by the caller) */
  fixed(dt: number): void;
  /** once per frame; dt is real seconds (clamped), alpha unused (no interpolation needed at 60 Hz) */
  frame(dt: number, realDt: number): void;
}

export class Loop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  /** 1 = normal; <1 slow motion (unlock slow-mo) */
  timeScale = 1;
  /** frame time in ms of the last frame (for the PerfGovernor) */
  lastFrameMs = 16;

  constructor(private readonly cb: LoopCallbacks) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number): void => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      const realDt = Math.min(0.1, (now - this.last) / 1000);
      this.lastFrameMs = now - this.last;
      this.last = now;
      const dt = realDt * this.timeScale;
      this.acc += dt;
      let steps = 0;
      while (this.acc >= PHYSICS_DT && steps < PHYSICS_MAX_SUBSTEPS) {
        this.cb.fixed(PHYSICS_DT);
        this.acc -= PHYSICS_DT;
        steps++;
      }
      // fell further behind: drop the backlog (slow motion instead of a spiral)
      if (this.acc > PHYSICS_DT) this.acc = 0;
      this.cb.frame(dt, realDt);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
