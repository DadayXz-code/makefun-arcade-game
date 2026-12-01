// Procedural WebAudio sound effects for STARFORGE SALVAGE. Every sound is
// synthesised from oscillators and filtered noise at play time — no audio
// files are loaded, so the game stays silent on disk and loud in the browser.
// The context is created on the first user gesture (browsers block audio
// before one) and every call is safe before that: it simply does nothing.
export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  /** Create (or resume) the context. Call from a key or pointer handler. */
  unlock() {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    if (!this.context) {
      this.context = new window.AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.context.destination);
      const length = Math.floor(this.context.sampleRate * 0.4);
      this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  /** One oscillator note with a pitch glide and a volume envelope. */
  tone({ type = 'sine', from = 440, to = null, seconds = 0.12, volume = 0.5, delay = 0 }) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + seconds);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  /** A burst of filtered noise, for impacts and explosions. */
  noise({ seconds = 0.25, volume = 0.5, cutoff = 1200, delay = 0 }) {
    if (!this.context || this.muted || !this.noiseBuffer) return;
    const now = this.context.currentTime + delay;
    const src = this.context.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + seconds + 0.05);
  }

  /** A caught shard: the pitch climbs with the combo, so streaks sing higher. */
  catchShard(combo) {
    const step = Math.min(combo, 24);
    const base = 520 * Math.pow(1.045, step);
    this.tone({ type: 'sine', from: base, to: base * 1.6, seconds: 0.11, volume: 0.42 });
    this.tone({ type: 'triangle', from: base * 2, to: base * 2.4, seconds: 0.08, volume: 0.14 });
  }

  catchGold() {
    this.tone({ type: 'sine', from: 880, to: 1320, seconds: 0.14, volume: 0.4 });
    this.tone({ type: 'sine', from: 1320, to: 1760, seconds: 0.16, volume: 0.32, delay: 0.07 });
    this.tone({ type: 'sine', from: 1760, to: 2349, seconds: 0.2, volume: 0.26, delay: 0.14 });
  }

  hit() {
    this.noise({ seconds: 0.3, volume: 0.55, cutoff: 900 });
    this.tone({ type: 'square', from: 160, to: 42, seconds: 0.32, volume: 0.4 });
  }

  shieldBlock() {
    this.tone({ type: 'square', from: 320, to: 640, seconds: 0.12, volume: 0.3 });
    this.noise({ seconds: 0.12, volume: 0.22, cutoff: 3200 });
  }

  powerUp() {
    this.tone({ type: 'triangle', from: 440, to: 440, seconds: 0.09, volume: 0.35 });
    this.tone({ type: 'triangle', from: 554, to: 554, seconds: 0.09, volume: 0.35, delay: 0.08 });
    this.tone({ type: 'triangle', from: 659, to: 880, seconds: 0.16, volume: 0.35, delay: 0.16 });
  }

  waveHorn() {
    this.tone({ type: 'sawtooth', from: 196, to: 196, seconds: 0.22, volume: 0.2 });
    this.tone({ type: 'sawtooth', from: 294, to: 294, seconds: 0.22, volume: 0.2, delay: 0.18 });
    this.tone({ type: 'sawtooth', from: 392, to: 392, seconds: 0.3, volume: 0.22, delay: 0.36 });
  }

  gameOver() {
    this.tone({ type: 'sawtooth', from: 392, to: 392, seconds: 0.25, volume: 0.28 });
    this.tone({ type: 'sawtooth', from: 311, to: 311, seconds: 0.25, volume: 0.28, delay: 0.22 });
    this.tone({ type: 'sawtooth', from: 233, to: 110, seconds: 0.5, volume: 0.3, delay: 0.44 });
    this.noise({ seconds: 0.5, volume: 0.2, cutoff: 500, delay: 0.1 });
  }

  click() {
    this.tone({ type: 'square', from: 660, to: 660, seconds: 0.05, volume: 0.2 });
  }

  /** A short launch jingle when a run starts. */
  launch() {
    this.tone({ type: 'triangle', from: 392, to: 392, seconds: 0.09, volume: 0.32 });
    this.tone({ type: 'triangle', from: 523, to: 523, seconds: 0.09, volume: 0.32, delay: 0.08 });
    this.tone({ type: 'triangle', from: 659, to: 784, seconds: 0.14, volume: 0.32, delay: 0.16 });
  }
}
