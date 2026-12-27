// Every sound is made here from oscillators and noise: no files to load, nothing to license.
export type Sound =
  | 'whoosh' | 'shut' | 'pop' | 'thud' | 'clack' | 'clink' | 'rumble' | 'roll' | 'motor' | 'lift' | 'honk' | 'hum' | 'gulp'
  | 'water' | 'quack' | 'paper' | 'meow' | 'bell' | 'tada' | 'ring' | 'creak' | 'tick' | 'zap';

export class Noise {
  on = true;
  #ctx: AudioContext | undefined;
  #out: GainNode | undefined;
  #hiss: AudioBuffer | undefined;

  /** Browsers let a page sound only after a tap: called from one. */
  wake() {
    if (!this.on) return;
    try {
      if (!this.#ctx) {
        this.#ctx = new AudioContext();
        this.#out = this.#ctx.createGain();
        this.#out.gain.value = 0.35;
        this.#out.connect(this.#ctx.destination);
        const b = this.#ctx.createBuffer(1, this.#ctx.sampleRate, this.#ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.#hiss = b;
      }
      if (this.#ctx.state !== 'running') void this.#ctx.resume().catch(() => {});
    } catch {}
  }

  #tone(type: OscillatorType, from: number, to: number, time: number, loud: number, at = 0) {
    const c = this.#ctx!;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + time);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.012, time / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    o.connect(g).connect(this.#out!);
    o.start(t);
    o.stop(t + time + 0.02);
  }
  #air(type: BiquadFilterType, from: number, to: number, time: number, loud: number, at = 0, q = 1) {
    const c = this.#ctx!;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.#hiss!;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + time);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + time * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    s.connect(f).connect(g).connect(this.#out!);
    s.start(t);
    s.stop(t + time + 0.02);
  }

  play(name: Sound, n = 0) {
    if (!this.on || this.#ctx?.state !== 'running') return;
    const up = 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][n % 8] / 12);
    switch (name) {
      case 'whoosh': return this.#air('bandpass', 300, 1800, 0.6, 0.5, 0, 1.2);
      case 'shut': return this.#air('bandpass', 1500, 300, 0.4, 0.35), this.#tone('sine', 160, 60, 0.18, 0.6, 0.38);
      case 'pop': return this.#tone('sine', 320 * up, 760 * up, 0.09, 0.4);
      case 'thud': return this.#tone('sine', 150, 48, 0.2, 0.8);
      case 'clack': return this.#tone('square', 220, 120, 0.05, 0.16), this.#air('highpass', 2000, 3000, 0.06, 0.2);
      case 'clink': return this.#tone('sine', 1320 * up, 1310 * up, 0.35, 0.2), this.#tone('sine', 3300 * up, 3290 * up, 0.18, 0.08);
      case 'rumble': return this.#air('lowpass', 120, 260, 1.8, 0.7), this.#tone('sawtooth', 46, 60, 1.8, 0.1);
      case 'roll': return this.#air('bandpass', 240, 320, 1.1, 0.45, 0, 3);
      case 'motor': return this.#tone('sawtooth', 95, 52, 1.6, 0.16), this.#air('lowpass', 300, 160, 1.6, 0.35);
      case 'lift': return this.#tone('triangle', 180, 420, 0.6, 0.14);
      case 'honk': return this.#tone('square', 392, 392, 0.13, 0.08), this.#tone('square', 392, 392, 0.2, 0.08, 0.18);
      case 'hum': return this.#tone('sawtooth', 130, 150, 1.8, 0.05), this.#air('bandpass', 900, 1100, 1.8, 0.09);
      case 'gulp': return this.#tone('sine', 520 * up, 200 * up, 0.12, 0.35);
      case 'water': return this.#air('bandpass', 1300, 900, 0.8, 0.22, 0, 2);
      case 'quack': return this.#tone('sawtooth', 620, 380, 0.14, 0.12), this.#tone('sawtooth', 560, 340, 0.16, 0.12, 0.18);
      case 'paper': return this.#air('highpass', 2500, 5200, 0.22, 0.25);
      case 'meow': return this.#tone('triangle', 520, 880, 0.18, 0.22), this.#tone('triangle', 860, 420, 0.34, 0.22, 0.16);
      case 'bell': return this.#tone('sine', 988, 985, 0.9, 0.35), this.#tone('sine', 784, 782, 1.1, 0.35, 0.32);
      case 'ring': for (let i = 0; i < 3; i++) (this.#tone('sine', 1175, 1170, 0.35, 0.3, i * 0.42), this.#tone('sine', 1568, 1560, 0.35, 0.2, i * 0.42 + 0.12)); return;
      case 'tada': [523, 659, 784, 1047].forEach((f, i) => this.#tone('triangle', f, f, 0.4, 0.28, i * 0.09)); return;
      case 'creak': return this.#tone('sawtooth', 90, 170, 0.7, 0.035), this.#air('bandpass', 500, 900, 0.9, 0.18);
      case 'tick': return this.#tone('sine', 900, 700, 0.04, 0.2);
      case 'zap': return this.#tone('sawtooth', 1400, 180, 0.5, 0.12), this.#tone('sine', 300, 1500, 0.7, 0.2, 0.1);
    }
  }
}
