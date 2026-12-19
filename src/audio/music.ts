// Step sequencer with a lookahead scheduler ("A Tale of Two Clocks"). 4 voices: bass, chords, lead, drums.
import type { AudioEngine } from './AudioEngine';
import { SONGS, type Song } from './songs';

const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21];
const LOOKAHEAD_S = 0.12;
const TICK_MS = 30;

export class Music {
  private song: Song | null = null;
  private songId = '';
  private step = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly a: AudioEngine) {}

  play(id: string): void {
    if (id === this.songId && this.timer) return;
    this.stop();
    const song = SONGS[id];
    if (!song) return;
    this.song = song;
    this.songId = id;
    this.step = 0;
    const ctx = this.a.ctx;
    if (!ctx) return;
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  /** Re-start after the AudioContext unlocks. */
  ensure(): void {
    if (this.songId && !this.timer && this.a.ctx) {
      const id = this.songId;
      this.songId = '';
      this.play(id);
    }
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.songId = '';
  }

  private schedule(): void {
    const ctx = this.a.ctx;
    const song = this.song;
    if (!ctx || !song || ctx.state !== 'running') return;
    const sixteenth = 60 / song.bpm / 4;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      const swing = this.step % 2 === 1 ? sixteenth * song.swing : 0;
      this.playStep(song, this.step, this.nextTime + swing, sixteenth);
      this.nextTime += sixteenth;
      this.step = (this.step + 1) % (16 * 16);
    }
  }

  private freq(song: Song, degree: number, octave = 0): number {
    const semis = MAJOR[((degree % 7) + 7) % 7]! + Math.floor(degree / 7) * 12 + octave * 12;
    return 440 * 2 ** ((song.root + semis - 69) / 12);
  }

  private playStep(song: Song, step: number, t: number, dur: number): void {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const phraseBar = bar % 4;
    const chord = song.chords[phraseBar] ?? 0;
    // drums
    if (song.kick[s] === 'x') this.kick(t);
    if (song.snare[s] === 'x') this.snare(t);
    if (song.hat[s] === 'x') this.hat(t, s % 4 === 0 ? 0.05 : 0.03);
    if (song.perc !== 'none' && song.percPat[s] === 'x') this.perc(song.perc, t, s);
    // bass
    const b = song.bass[s];
    if (b && b !== '.') {
      const deg = chord + (b === 'o' ? 4 : 0);
      this.note(song.bassWave, this.freq(song, deg, b === '+' ? -1 : -2), t, dur * 1.8, 0.16, 900);
    }
    // chords on beats 1 and 3
    if (s === 0 || s === 8) {
      for (const k of [0, 2, 4]) this.note(song.chordWave, this.freq(song, chord + k, 0), t, dur * 7, 0.035, 2200, 0.03);
    }
    // lead (bars 9–12 use the variation; bars 13–16 go up an octave)
    const phrase = bar >= 8 && bar < 12 ? song.leadB : song.lead;
    const ch = phrase[phraseBar]?.[s];
    if (ch && ch !== '.') {
      const deg = ch.charCodeAt(0) - 97;
      this.note(song.leadWave, this.freq(song, deg, bar >= 12 ? 1 : 0), t, dur * 1.7, 0.06, 3200);
    }
  }

  private note(wave: OscillatorType, f: number, t: number, dur: number, vol: number, cutoff: number, attack = 0.005): void {
    const ctx = this.a.ctx!;
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.value = f;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt);
    flt.connect(g);
    g.connect(this.a.music);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private kick(t: number): void {
    const ctx = this.a.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g);
    g.connect(this.a.music);
    o.start(t);
    o.stop(t + 0.2);
  }

  private noiseHit(t: number, dur: number, vol: number, type: BiquadFilterType, f: number): void {
    const ctx = this.a.ctx!;
    const buf = this.a.noiseBuffer();
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.a.music);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }

  private snare(t: number): void {
    this.noiseHit(t, 0.12, 0.16, 'bandpass', 1800);
  }
  private hat(t: number, vol: number): void {
    this.noiseHit(t, 0.03, vol, 'highpass', 7000);
  }
  private perc(kind: string, t: number, s: number): void {
    const ctx = this.a.ctx!;
    if (kind === 'bongo') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(s % 3 ? 320 : 240, t);
      o.frequency.exponentialRampToValueAtTime(180, t + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g);
      g.connect(this.a.music);
      o.start(t);
      o.stop(t + 0.15);
    } else {
      // clank: short metallic FM
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const mg = ctx.createGain();
      car.frequency.value = 520;
      mod.frequency.value = 733;
      mg.gain.value = 900;
      mod.connect(mg);
      mg.connect(car.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      car.connect(g);
      g.connect(this.a.music);
      car.start(t);
      mod.start(t);
      car.stop(t + 0.12);
      mod.stop(t + 0.12);
    }
  }
}
