// speechSynthesis wrapper (§8.6). Always paired with a jingle by the caller, so silence is fine.

export class Voice {
  enabled = false;
  private lastSpoken = new Map<string, number>();

  static available(): boolean {
    try {
      return typeof speechSynthesis !== 'undefined' && speechSynthesis.getVoices().length > 0;
    } catch {
      return false;
    }
  }

  /** Voices can load late (Firefox/speech-dispatcher); call back once they appear. */
  static onVoices(cb: () => void): void {
    try {
      if (typeof speechSynthesis === 'undefined') return;
      speechSynthesis.addEventListener('voiceschanged', cb, { once: true });
    } catch {
      /* no speech support */
    }
  }

  say(text: string, minGapS = 2.5): void {
    if (!this.enabled || typeof speechSynthesis === 'undefined') return;
    const now = performance.now() / 1000;
    if ((this.lastSpoken.get(text) ?? -99) > now - minGapS) return;
    this.lastSpoken.set(text, now);
    try {
      if (speechSynthesis.speaking) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.pitch = 1.2;
      u.rate = 0.9;
      u.volume = 1;
      const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('en')) ?? null;
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch {
      /* ignore */
    }
  }
}
