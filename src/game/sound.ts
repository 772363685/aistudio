class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private broken = false;
  public on = true;

  public ensure(): AudioContext | null {
    if (this.broken) return null;
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) {
          this.broken = true;
          return null;
        }
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.8;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running' && this.ctx.resume) {
        this.ctx.resume().catch(() => undefined);
      }
      return this.ctx;
    } catch {
      this.broken = true;
      return null;
    }
  }

  private blip(opt: {
    freq: number;
    to?: number;
    dur?: number;
    delay?: number;
    gain?: number;
    type?: OscillatorType;
  }): void {
    if (!this.on) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    try {
      const t0 = ctx.currentTime + (opt.delay ?? 0);
      const dur = opt.dur ?? 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = opt.type ?? 'triangle';
      osc.frequency.setValueAtTime(opt.freq, t0);
      if (opt.to) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, opt.to), t0 + dur);
      }
      const peak = opt.gain ?? 0.12;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // silent degradation
    }
  }

  public click(): void {
    this.blip({ freq: 880, to: 680, dur: 0.05, type: 'triangle', gain: 0.06 });
  }

  public correct(): void {
    this.blip({ freq: 659.25, dur: 0.11, gain: 0.12 });
    this.blip({ freq: 880, dur: 0.13, delay: 0.08, gain: 0.13 });
    this.blip({ freq: 1318.5, dur: 0.22, delay: 0.16, gain: 0.1, type: 'sine' });
  }

  public wrong(): void {
    this.blip({ freq: 310, to: 155, dur: 0.28, type: 'sawtooth', gain: 0.08 });
    this.blip({ freq: 195, to: 110, dur: 0.3, delay: 0.03, type: 'triangle', gain: 0.06 });
  }

  public step(): void {
    this.blip({ freq: 580, to: 920, dur: 0.09, gain: 0.1 });
    this.blip({ freq: 1180, dur: 0.06, delay: 0.06, gain: 0.05, type: 'sine' });
  }

  public back(): void {
    this.blip({ freq: 520, to: 210, dur: 0.22, gain: 0.1 });
  }

  public boost(): void {
    const freqs = [523, 659, 784, 1046, 1318];
    freqs.forEach((f, i) => {
      this.blip({ freq: f, dur: 0.12, delay: i * 0.045, gain: 0.09, type: 'triangle' });
    });
  }

  public star(): void {
    this.blip({ freq: 1046.5, dur: 0.14, gain: 0.09, type: 'sine' });
    this.blip({ freq: 1568, dur: 0.24, delay: 0.09, gain: 0.1, type: 'sine' });
  }

  public shield(): void {
    this.blip({ freq: 440, to: 660, dur: 0.18, gain: 0.09, type: 'sine' });
    this.blip({ freq: 660, to: 880, dur: 0.2, delay: 0.09, gain: 0.07, type: 'triangle' });
  }

  public shieldBlock(): void {
    this.blip({ freq: 720, to: 540, dur: 0.14, gain: 0.1, type: 'triangle' });
    this.blip({ freq: 980, dur: 0.18, delay: 0.08, gain: 0.08, type: 'sine' });
  }

  public diceRoll(): void {
    for (let i = 0; i < 6; i++) {
      this.blip({
        freq: 380 + ((i * 117) % 340),
        to: 260,
        dur: 0.045,
        delay: i * 0.065,
        type: 'triangle',
        gain: 0.07,
      });
    }
  }

  public tick(): void {
    this.blip({ freq: 1020, dur: 0.04, type: 'sine', gain: 0.04 });
  }

  public start(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.blip({ freq: f, dur: 0.16, delay: i * 0.07, gain: 0.1 });
    });
  }

  public win(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((f, i) => {
      this.blip({
        freq: f,
        dur: 0.28,
        delay: i * 0.1,
        gain: 0.12,
        type: i % 2 === 0 ? 'triangle' : 'sine',
      });
    });
    this.blip({ freq: 2093, dur: 0.55, delay: 0.68, gain: 0.08, type: 'sine' });
  }
}

export const sound = new SoundEngine();
