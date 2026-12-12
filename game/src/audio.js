// Synthesized WebAudio: no audio files, no network. Soft steps on stone,
// a seed chime, a brass-key jingle, a gate fanfare, and gentle birdsong
// while a garden is being raced. M toggles mute; the context only starts
// after the first user gesture, as browsers require.
export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.birdTimer = 0;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, { type = 'sine', gain = 0.15, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step() { this.tone(180 + Math.random() * 60, 0.07, { type: 'triangle', gain: 0.045 }); }
  seed() { this.tone(1175, 0.18, { gain: 0.12 }); this.tone(1568, 0.26, { gain: 0.1, delay: 0.07 }); }
  key() { [880, 1109, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', gain: 0.13, delay: i * 0.08 })); }
  gateLocked() { this.tone(220, 0.16, { type: 'square', gain: 0.05 }); this.tone(185, 0.22, { type: 'square', gain: 0.05, delay: 0.13 }); }
  caught() { this.tone(520, 0.35, { type: 'triangle', gain: 0.14, slide: -300 }); }
  hint() { this.tone(784, 0.14, { gain: 0.09 }); this.tone(1047, 0.2, { gain: 0.09, delay: 0.09 }); }
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.34, { type: 'triangle', gain: 0.16, delay: i * 0.13 }));
    this.tone(1319, 0.7, { gain: 0.14, delay: 0.8 });
  }
  click() { this.tone(660, 0.06, { type: 'triangle', gain: 0.07 }); }

  // Ambient birdsong: an occasional two-note chirp while playing.
  updateBirds(dt, active) {
    if (!this.ctx || this.muted || !active) return;
    this.birdTimer -= dt;
    if (this.birdTimer > 0) return;
    this.birdTimer = 2.5 + Math.random() * 4;
    const base = 2400 + Math.random() * 900;
    this.tone(base, 0.09, { gain: 0.028, slide: 500 });
    this.tone(base + 350, 0.11, { gain: 0.024, slide: -250, delay: 0.13 });
  }
}
