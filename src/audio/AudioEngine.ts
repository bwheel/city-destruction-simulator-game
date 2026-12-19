// AudioContext, buses (sfx/music → master → limiter), unlock-on-gesture, ducking (§8.4).

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  musicDuck!: GainNode;
  private noise: AudioBuffer | null = null;
  private counts = new Map<string, number>();
  private vols = { master: 0.8, music: 0.4, sfx: 0.9 };
  muted = false;

  /** Create/resume the context. Must be called from a user gesture (the big ▶ Play button). */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.15;
      limiter.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.connect(limiter);
      this.sfx = this.ctx.createGain();
      this.sfx.connect(this.master);
      this.musicDuck = this.ctx.createGain();
      this.musicDuck.connect(this.master);
      this.music = this.ctx.createGain();
      this.music.connect(this.musicDuck);
      const len = this.ctx.sampleRate * 1.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  setVolumes(master: number, music: number, sfx: number): void {
    this.vols = { master, music, sfx };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vols.master, t, 0.02);
    this.music.gain.setTargetAtTime(this.vols.music * 0.55, t, 0.02);
    this.sfx.gain.setTargetAtTime(this.vols.sfx * 0.7, t, 0.02);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }
  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Duck the music 30% for 0.5 s on big events. */
  duck(amount = 0.3, dur = 0.5): void {
    if (!this.ctx) return;
    const g = this.musicDuck.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(1 - amount, t + 0.05);
    g.linearRampToValueAtTime(1, t + dur);
  }

  /** Limit simultaneous instances per sound name. Returns false if over the limit. */
  claim(name: string, max: number, dur: number): boolean {
    const n = this.counts.get(name) ?? 0;
    if (n >= max) return false;
    this.counts.set(name, n + 1);
    setTimeout(() => this.counts.set(name, Math.max(0, (this.counts.get(name) ?? 1) - 1)), dur * 1000);
    return true;
  }

  noiseBuffer(): AudioBuffer | null {
    return this.noise;
  }
}
