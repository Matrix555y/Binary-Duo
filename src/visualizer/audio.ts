export interface AudioFeatures {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  beat: number;
  bpm: number | null;
  beatPhase: number;
  spectrum: Float32Array;
  waveform: Float32Array;
  live: boolean;
}

export class Analysis implements AudioFeatures {
  bass = 0;
  mid = 0;
  treble = 0;
  energy = 0;
  beat = 0;
  bpm: number | null = null;
  beatPhase = 0;
  live = false;
  spectrum = new Float32Array(64);
  waveform = new Float32Array(256);
  private bins = new Uint8Array(1024);
  private samples = new Uint8Array(2048);
  private previous = new Uint8Array(1024);
  rms = 0;
  private threshold = 0;
  private elapsed = 0;
  private last = -1;
  private silent = 0;
  private lastMeter?: AnalyserNode;
  private history = new Float32Array(400);
  private onsets: number[] = [];
  private variability = 0;
  private tempo = 0;
  private pending = 0;
  private repeats = 0;
  private tick = 0;
  private estimate() {
    let best = 0,
      period = 0;
    for (let lag = 17; lag <= 50; lag++) {
      let score = 0;
      for (let i = lag; i < this.history.length; i++)
        score += this.history[i] * this.history[i - lag];
      if (score > best) {
        best = score;
        period = lag;
      }
    }
    // Refine the coarse 20 ms autocorrelation with actual onset timestamps.
    if (this.elapsed - this.last > 2) {
      this.bpm = null;
      this.tempo = 0;
      return;
    }
    const times = this.onsets.filter((t) => this.elapsed - t < 7);
    if (times.length < 3) return;
    let peak = 0,
      candidate = 0;
    for (let bpm = 60; bpm <= 180; bpm++) {
      const interval = 60 / bpm;
      let votes = 0;
      for (let j = times.length - 1; j > 0; j--) {
        for (let i = j - 1; i >= 0; i--) {
          const d = times[j] - times[i];
          if (d > 3.1) break;
          const beats = Math.round(d / interval);
          if (beats < 1 || beats > 5) continue;
          const residual = (d - beats * interval) / 0.04;
          votes +=
            (Math.exp(-residual * residual) / beats ** 0.7) *
            (1 - (this.elapsed - times[j]) * 0.11);
        }
      }
      if (best > 1 && Math.abs(interval - period / 50) < 0.024) votes *= 1.08;
      if (this.tempo && Math.abs(bpm - this.tempo) < 4) votes *= 1.09;
      if (votes > peak) {
        peak = votes;
        candidate = bpm;
      }
    }
    if (peak > 1.45) {
      // Preserve the established pulse when the bass starts accenting alternate beats.
      if (this.tempo && Math.abs(2 * candidate - this.tempo) < 5) candidate *= 2;
      if (this.tempo && Math.abs(candidate - this.tempo) > 7) {
        this.repeats = Math.abs(candidate - this.pending) < 4 ? this.repeats + 1 : 1;
        this.pending = candidate;
        if (this.repeats < 3) return;
      }
      this.repeats = 0;
      this.tempo =
        Math.abs(candidate - this.tempo) > 7 ? candidate : this.tempo * 0.58 + candidate * 0.42;
      this.bpm = Math.round(this.tempo);
    }
  }
  read(dt: number, meter?: AnalyserNode) {
    if (meter !== this.lastMeter) {
      this.silent = 0;
      this.lastMeter = meter;
    }
    if (meter) {
      if (this.samples.length !== meter.fftSize) {
        this.samples = new Uint8Array(meter.fftSize);
        this.bins = new Uint8Array(meter.frequencyBinCount);
      }
      meter.getByteFrequencyData(this.bins);
      meter.getByteTimeDomainData(this.samples);
      let power = 0;
      for (const sample of this.samples) power += ((sample - 128) / 128) ** 2;
      this.rms = Math.sqrt(power / this.samples.length);
      for (let i = 0; i < 256; i++)
        this.waveform[i] = (this.samples[Math.floor((i * this.samples.length) / 256)] - 128) / 128;
    }
    return this.update(dt, meter ? this.bins : null, meter?.context.sampleRate ?? 48000);
  }
  update(dt: number, bins: Uint8Array | null, rate: number) {
    this.elapsed += dt;
    this.silent = bins?.some((x) => x > 1) ? 0 : this.silent + dt;
    const real = !!bins && this.silent < 2;
    const binWidth = rate / (2 * (bins?.length || 1024));
    if (bins && this.previous.length !== bins.length) this.previous = new Uint8Array(bins.length);
    if (this.live !== real) {
      this.history.fill(0);
      this.previous.fill(0);
      this.threshold = this.variability = this.tempo = 0;
      this.onsets = [];
      this.last = -1;
      this.bpm = null;
      this.live = real;
    }
    const phase = ((this.elapsed * 112) / 60) % 1;
    let flux = 0;
    if (real && bins) {
      for (let i = 1; i < Math.min(bins.length, Math.ceil(200 / binWidth)); i++) {
        flux += Math.max(0, bins[i] - this.previous[i]) / 255;
        this.previous[i] = bins[i];
      }
      for (let i = 0; i < 64; i++) {
        const start = (20 * 1000 ** (i / 64)) / binWidth,
          end = Math.min(bins.length, Math.ceil(start * 1000 ** (1 / 64)));
        let peak = 0;
        for (let j = Math.max(1, Math.floor(start)); j < end; j++) peak = Math.max(peak, bins[j]);
        this.spectrum[i] = peak / 255;
      }
    } else {
      this.bpm = 112;
      for (let i = 0; i < 64; i++)
        this.spectrum[i] =
          0.11 +
          0.18 * (1 + Math.sin(i * 0.4 + this.elapsed * 4)) +
          0.48 * Math.exp(-phase * (i < 20 ? 6 : 11));
      for (let i = 0; i < 256; i++)
        this.waveform[i] = Math.sin(i * 0.17 + this.elapsed * 5) * this.spectrum[i % 64];
    }
    const hit = real
      ? flux > Math.max(0.065, this.threshold * 1.5 + this.variability * 1.35)
      : phase < (dt * 112) / 60;
    this.variability +=
      (Math.abs(flux - this.threshold) - this.variability) * (1 - Math.exp(-dt * 3));
    this.threshold += (flux - this.threshold) * (1 - Math.exp(-dt * 3));
    const tick = Math.floor(this.elapsed * 50);
    if (tick > this.tick) {
      const n = Math.min(400, tick - this.tick);
      this.history.copyWithin(0, n);
      this.history.fill(0, 400 - n);
      this.tick = tick;
      if (real && tick % 25 < n) this.estimate();
    }
    this.beat *= Math.exp(-dt * 7);
    this.beatPhase = (this.beatPhase + (dt * (this.bpm ?? 0)) / 60) % 1;
    if (hit && this.elapsed - this.last >= 0.18) {
      if (real) {
        this.onsets.push(this.elapsed);
        if (this.onsets.length > 40) this.onsets.shift();
      }
      this.history[399] = 1;
      this.last = this.elapsed;
      this.beat = 1;
      const offset = Math.round(this.beatPhase) - this.beatPhase;
      if (!this.bpm || this.onsets.length <= 4) this.beatPhase = 0;
      else if (Math.abs(offset) < 0.26) this.beatPhase = (1 + this.beatPhase + 0.45 * offset) % 1;
    }
    if (!real) this.beatPhase = phase;
    const band = (low: number, high: number, old: number) => {
      const first = Math.max(1, Math.ceil(low / binWidth));
      const last = Math.min(bins?.length ?? 0, Math.ceil(high / binWidth));
      let power = 0;
      if (real && bins) for (let i = first; i < last; i++) power += (bins[i] / 255) ** 2;
      const value = Math.sqrt(power / Math.max(1, last - first));
      return old + (value - old) * (1 - Math.exp(-dt * (value > old ? 36 : 6)));
    };
    this.bass = band(40, 160, this.bass);
    this.mid = band(160, 2000, this.mid);
    this.treble = band(2000, 8000, this.treble);
    this.energy = real ? this.rms : 0;
    return this;
  }
}

export function demo(ctx: AudioContext, out: AudioNode) {
  const bus = ctx.createGain();
  bus.gain.value = 0.18;
  bus.connect(out);
  let next = ctx.currentTime + 0.04,
    step = 0;
  function tone(hz: number, end: number, duration: number, level: number) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.setValueAtTime(hz, next);
    osc.frequency.exponentialRampToValueAtTime(end, next + duration * 0.45);
    gain.gain.setValueAtTime(0.001, next);
    gain.gain.linearRampToValueAtTime(level, next + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, next + duration);
    osc.connect(gain).connect(bus);
    osc.start(next);
    osc.stop(next + duration);
  }
  function schedule() {
    next = Math.max(next, ctx.currentTime);
    while (next < ctx.currentTime + 0.25) {
      const root = [110, 87.31, 98, 82.41][Math.floor(step / 8) % 4];
      if (step % 2 === 0) tone(155, 43, 0.34, 1);
      else tone(7200, 5200, 0.06, 0.085);
      if (step % 8 === 0) for (const r of [1, 1.5, 2]) tone(root * r, root * r, 2, 0.22);
      const note = root * [2, 3, 4, 6, 4, 3, 4, 3][step % 8];
      tone(note, note, 0.42, 0.18);
      step++;
      next += 30 / 112;
    }
  }
  schedule();
  const timer = setInterval(schedule, 80);
  return () => {
    clearInterval(timer);
    bus.disconnect();
  };
}
