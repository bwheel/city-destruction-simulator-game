// Synthesized sound recipes (§8.4). Every sound is made in code: no audio files.
import type { AudioEngine } from './AudioEngine';

type Wave = OscillatorType;

const PENTA = [0, 2, 4, 7, 9];

export class Sfx {
  constructor(private readonly a: AudioEngine) {}

  private get ctx(): AudioContext | null {
    return this.a.ready ? this.a.ctx : null;
  }

  /** ±5% pitch variation to avoid repetition */
  private vary(f: number): number {
    return f * (0.95 + Math.random() * 0.1);
  }

  private env(g: GainNode, t: number, vol: number, attack: number, dur: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.max(0.002, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  tone(wave: Wave, f0: number, f1: number, dur: number, vol: number, opts: { attack?: number; when?: number; dest?: AudioNode; vibrato?: number; vibRate?: number; filter?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + (opts.when ?? 0);
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    this.env(g, t, vol, opts.attack ?? 0.005, dur);
    let node: AudioNode = o;
    if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.filter;
      o.connect(f);
      node = f;
    }
    if (opts.vibrato) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = opts.vibRate ?? 7;
      const lg = ctx.createGain();
      lg.gain.value = opts.vibrato;
      lfo.connect(lg);
      lg.connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    node.connect(g);
    g.connect(opts.dest ?? this.a.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise(dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, opts: { q?: number; when?: number; attack?: number; dest?: AudioNode } = {}): void {
    const ctx = this.ctx;
    const buf = this.a.noiseBuffer();
    if (!ctx || !buf) return;
    const t = ctx.currentTime + (opts.when ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = opts.q ?? 1;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    this.env(g, t, vol, opts.attack ?? 0.004, dur);
    src.connect(f);
    f.connect(g);
    g.connect(opts.dest ?? this.a.sfx);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  fmClang(base: number, dur: number, vol: number, when = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const mg = ctx.createGain();
    car.frequency.value = base;
    mod.frequency.value = base * 1.41;
    mg.gain.setValueAtTime(base * 3, t);
    mg.gain.exponentialRampToValueAtTime(1, t + dur);
    mod.connect(mg);
    mg.connect(car.frequency);
    const g = ctx.createGain();
    this.env(g, t, vol, 0.002, dur);
    car.connect(g);
    g.connect(this.a.sfx);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.05);
    mod.stop(t + dur + 0.05);
  }

  // ---------- weapons ----------
  laserPew(tier = 1): void {
    if (!this.a.claim('pew', 4, 0.12)) return;
    this.tone('sawtooth', this.vary(1200 + tier * 150), 300, 0.12, 0.12, { filter: 3500 });
  }
  sizzle(): void {
    if (!this.a.claim('sizzle', 3, 0.15)) return;
    this.noise(0.15, 0.08, 'highpass', 4000, 6000);
  }
  toastPop(): void {
    if (!this.a.claim('pop', 6, 0.25)) return;
    this.sizzle();
    this.tone('triangle', this.vary(400), 260, 0.12, 0.35, { when: 0.06 });
    this.noise(0.06, 0.25, 'bandpass', 1500, 900, { when: 0.06, q: 2 });
  }
  boltZip(tier = 1): void {
    if (!this.a.claim('zip', 3, 0.2)) return;
    this.tone('square', this.vary(900 - tier * 120), 1800, 0.16, 0.07, { vibrato: 120, vibRate: 40, filter: 4000 });
    this.noise(0.03, 0.2, 'highpass', 3000, 3000, { when: 0.15 });
  }
  shatter(big = false): void {
    if (!this.a.claim('shatter', 4, 0.4)) return;
    const n = big ? 10 : 6 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.tone('sine', 2000 + Math.random() * 3000, 1800 + Math.random() * 2000, 0.12, 0.07, { when: Math.random() * 0.3 });
  }
  rocketWhoosh(): void {
    if (!this.a.claim('whoosh', 4, 0.35)) return;
    this.noise(0.35, 0.12, 'bandpass', 3000, 400, { q: 3 });
  }
  rocketBoom(tier = 1): void {
    if (!this.a.claim('boom', 4, 0.5)) return;
    this.noise(0.35 + tier * 0.05, 0.4, 'lowpass', 1800, 200);
    this.tone('sine', 180, 60, 0.4, 0.5);
    this.fmClang(this.vary(220), 0.25, 0.12);
  }
  crumple(): void {
    if (!this.a.claim('crumple', 4, 0.4)) return;
    this.fmClang(this.vary(140), 0.3, 0.18);
    this.tone('sine', 300, 900, 0.25, 0.12, { vibrato: 60, vibRate: 18, when: 0.08 });
  }
  /** basic toy hit: a hollow plastic bonk */
  plasticBonk(): void {
    if (!this.a.claim('bonk', 3, 0.12)) return;
    this.tone('square', this.vary(520), 380, 0.08, 0.1, { filter: 1800 });
    this.tone('sine', this.vary(260), 200, 0.1, 0.2);
  }
  /** basic toy break: a bright pop */
  plasticPop(big = false): void {
    if (!this.a.claim('ppop', 5, 0.2)) return;
    this.tone('sine', this.vary(big ? 500 : 700), big ? 1300 : 1700, 0.09, 0.3);
    this.noise(0.05, 0.25, 'bandpass', 2500, 1800, { q: 3 });
    this.tone('triangle', this.vary(1400), 1400, 0.12, 0.08, { when: 0.07 });
  }
  /** a damage stage (§5.3): a clunk that rises in pitch with each stage */
  stageClunk(stage: number): void {
    if (!this.a.claim('stage', 3, 0.15)) return;
    const f = 180 * 2 ** ((Math.max(1, stage) - 1) * 4 / 12);
    this.tone('triangle', f, f * 0.7, 0.16, 0.28);
    this.noise(0.06, 0.15, 'lowpass', 900, 300);
    this.tone('sine', f * 4, f * 4, 0.1, 0.06, { when: 0.06 });
  }
  boing(): void {
    if (!this.a.claim('boing', 2, 0.35)) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(500, t + 0.1);
    o.frequency.exponentialRampToValueAtTime(250, t + 0.35);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 14;
    const lg = ctx.createGain();
    lg.gain.value = 30;
    lfo.connect(lg);
    lg.connect(o.frequency);
    const g = ctx.createGain();
    this.env(g, t, 0.35, 0.01, 0.35);
    o.connect(g);
    g.connect(this.a.sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.4);
    lfo.stop(t + 0.4);
  }
  clunk(): void {
    if (!this.a.claim('clunk', 2, 0.4)) return;
    this.tone('sine', 120, 60, 0.15, 0.45);
    this.noise(0.08, 0.2, 'lowpass', 600, 200);
    this.tone('triangle', 880, 880, 0.12, 0.12, { when: 0.12 });
    this.tone('triangle', 660, 660, 0.18, 0.12, { when: 0.24 });
  }
  protectedDing(): void {
    if (!this.a.claim('ding', 2, 0.5)) return;
    this.tone('sine', 1568, 1568, 0.5, 0.15);
    this.tone('sine', 3136, 3136, 0.3, 0.05);
  }
  comboDing(chain: number): void {
    const f = 660 * 2 ** (Math.min(chain, 24) / 12);
    this.tone('triangle', f, f, 0.25, 0.12);
    this.tone('sine', f * 2, f * 2, 0.2, 0.05);
  }

  // ---------- vehicles ----------
  trainHorn(): void {
    if (!this.a.claim('horn', 1, 0.9)) return;
    for (const f of [220, 330]) {
      this.tone('sawtooth', f, f, 0.8, 0.08, { attack: 0.12, filter: 1200 });
      this.tone('sawtooth', f * 1.01, f * 1.01, 0.8, 0.06, { attack: 0.12, filter: 1200 });
    }
  }
  chug(): void {
    this.noise(0.08, 0.05, 'bandpass', 500, 300, { q: 2 });
  }
  crossingBell(): void {
    this.tone('square', 1320, 1320, 0.12, 0.05, { filter: 3000 });
  }
  carBeep(): void {
    if (!this.a.claim('beep', 2, 0.3)) return;
    this.tone('square', 520, 520, 0.08, 0.06, { filter: 2000 });
    this.tone('square', 520, 520, 0.08, 0.06, { filter: 2000, when: 0.12 });
  }
  fireSiren(dur = 1.6): void {
    this.tone('sine', 600, 1100, dur / 2, 0.09, { attack: 0.1 });
    this.tone('sine', 1100, 600, dur / 2, 0.09, { attack: 0.05, when: dur / 2 });
  }
  policeSiren(): void {
    for (let i = 0; i < 4; i++) this.tone('square', i % 2 ? 660 : 880, i % 2 ? 660 : 880, 0.32, 0.05, { when: i * 0.35, filter: 2500 });
  }

  // ---------- catastrophes ----------
  dinoRoar(): void {
    if (!this.a.claim('roar', 1, 1.2)) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, t);
    o.frequency.linearRampToValueAtTime(90, t + 0.6);
    o.frequency.exponentialRampToValueAtTime(400, t + 0.9);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 4;
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(1200, t + 0.4);
    f.frequency.linearRampToValueAtTime(700, t + 0.8);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 9;
    const lg = ctx.createGain();
    lg.gain.value = 12;
    lfo.connect(lg);
    lg.connect(o.frequency);
    const g = ctx.createGain();
    this.env(g, t, 0.35, 0.05, 0.95);
    o.connect(f);
    f.connect(g);
    g.connect(this.a.sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 1);
    lfo.stop(t + 1);
  }
  stomp(big = false): void {
    if (!this.a.claim('stomp', 2, 0.3)) return;
    this.tone('sine', big ? 90 : 120, 40, 0.3, 0.6);
    this.noise(0.15, 0.25, 'lowpass', 500, 100);
  }
  meteorWhistle(): void {
    if (!this.a.claim('whistle', 4, 0.9)) return;
    this.tone('sine', this.vary(2400), 500, 0.8, 0.05);
  }
  ufoWoo(): void {
    this.tone('sine', 500, 500, 1.6, 0.1, { vibrato: 120, vibRate: 1.6, attack: 0.2 });
  }
  tractorHum(): void {
    this.tone('triangle', 110, 110, 1.2, 0.06, { vibrato: 6, vibRate: 5, attack: 0.2 });
  }
  robotTransform(): void {
    for (let i = 0; i < 10; i++) this.noise(0.03, 0.2, 'highpass', 2500, 2500, { when: i * 0.12 });
    this.tone('sawtooth', 120, 900, 1.6, 0.07, { filter: 2000, when: 0.6 });
    this.tone('square', 90, 50, 0.25, 0.25, { when: 2.4, filter: 800 });
    this.noise(0.2, 0.3, 'lowpass', 900, 200, { when: 2.4 });
  }

  // ---------- rescue and UI ----------
  bloop(step: number): void {
    if (!this.a.claim('bloop', 6, 0.15)) return;
    const deg = PENTA[step % 5]!;
    const oct = Math.floor(step / 5) % 3;
    const f = 440 * 2 ** ((deg + oct * 12 - 9) / 12);
    this.tone('sine', f, f * 1.3, 0.12, 0.15);
  }
  jingle(kind: 'unlock' | 'complete' | 'meterFull' | 'levelStart' | 'card' | 'small'): void {
    const seqs: Record<string, number[]> = {
      unlock: [0, 4, 7, 12, 16],
      complete: [0, 4, 7, 12, 7, 12, 16, 19],
      meterFull: [0, 7, 12, 16, 19, 24],
      levelStart: [0, 4, 7, 12],
      card: [7, 12],
      small: [12, 16],
    };
    const notes = seqs[kind] ?? [0];
    const step = kind === 'complete' ? 0.11 : 0.09;
    notes.forEach((n, i) => {
      const f = 523.25 * 2 ** (n / 12);
      this.tone('square', f, f, step * 1.6, 0.06, { when: i * step, filter: 3000 });
      this.tone('triangle', f, f, step * 2, 0.1, { when: i * step });
    });
  }
  drumroll(dur = 0.8): void {
    for (let t = 0; t < dur; t += 0.05) this.noise(0.04, 0.05 + t * 0.1, 'bandpass', 900, 900, { when: t, q: 1.5 });
  }
  uiClick(): void {
    this.tone('triangle', 900, 700, 0.05, 0.1);
  }
  uiHover(): void {
    this.tone('sine', 1400, 1500, 0.03, 0.03);
  }
}
