import { BAR, BEAT, BARS, arrivals } from './show.config';
const m2f = (m: number) => 440 * 2 ** ((m - 69) / 12);
const CH: [string, number, number[]][] = [
  /* название, бас (MIDI), голоса пэда (MIDI) */ ['Dmaj9', 38, [50, 57, 61, 64, 66]],
  ['Bm9', 35, [47, 54, 57, 61, 62]],
  ['Gmaj7#11', 31, [43, 59, 61, 62, 66]],
  ['A6/9', 33, [45, 57, 59, 61, 64, 66]],
  ['Bm9', 35, [47, 54, 57, 61, 62]],
  ['Gmaj7#11', 31, [43, 59, 61, 62, 66]],
  ['Dmaj9', 38, [50, 57, 61, 64, 66]],
];
const rng = (s: number) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Note = {
  t: number;
  type: 'pad' | 'sub' | 'bell' | 'pulse' | 'arrival';
  midi: number;
  dur: number;
  vel: number;
  pan: number;
};
export function composeEvents(seed = 7) {
  const R = rng(seed);
  // Preserve the reference score independently of device sample rate.
  for (let i = 0; i < 44100 * 9; i++) R();
  const notes: Note[] = [];
  CH.forEach(([, root, chord], k) => {
    const t = k * 2 * BAR,
      prog = Math.sin((Math.PI * k) / 6);
    chord.forEach((midi, i) =>
      notes.push({
        type: 'pad',
        t,
        midi,
        dur: 2 * BAR,
        pan: (i / (chord.length - 1)) * 1.2 - 0.6,
        vel: prog,
      })
    );
    notes.push({ type: 'sub', t, midi: root, dur: 2 * BAR, pan: 0, vel: 1 });
    for (let bar = k * 2; bar < k * 2 + 2; bar++) {
      if (bar < 2 || bar >= 13) continue;
      for (let s = 0; s < 8; s++)
        if (R() < 0.28 + 0.3 * prog)
          notes.push({
            type: 'bell',
            t: bar * BAR + (s * BEAT) / 2,
            midi: chord[Math.floor(R() * chord.length)] + (R() < 0.5 ? 24 : 12),
            vel: 0.6 + R() * 0.4,
            pan: R() * 1.6 - 0.8,
            dur: 2.7,
          });
    }
  });
  for (let bar = 6; bar < 12; bar++)
    for (const beat of [0, 2])
      notes.push({
        type: 'pulse',
        t: bar * BAR + beat * BEAT,
        midi: 42,
        dur: 0.55,
        vel: 0.8,
        pan: 0,
      });
  for (const bar of arrivals)
    notes.push({
      type: 'arrival',
      t: bar * BAR,
      midi: Math.max(...CH[bar >> 1][2]) + 12,
      vel: 1,
      pan: 0,
      dur: 2.7,
    });
  return notes.sort((a, b) => a.t - b.t);
}
export function play(
  ctx: BaseAudioContext,
  t0: number,
  events: Note[],
  output: AudioNode = ctx.destination,
  seed = 7
) {
  const sources: OscillatorNode[] = [];
  function osc() {
    const o = ctx.createOscillator();
    sources.push(o);
    return o;
  }
  const R = rng(seed);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, Math.max(0, t0));
  master.gain.linearRampToValueAtTime(0.8, Math.max(0, t0) + 2);
  const end = t0 + BARS * BAR;
  master.gain.setValueAtTime(0.8, end + 0.5);
  master.gain.linearRampToValueAtTime(0, end + 5);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.ratio.value = 3;
  master.connect(comp);
  comp.connect(output);
  /* реверберация: шум, затухающий 4,5 секунды, слегка приглушённый */
  const len = Math.floor(ctx.sampleRate * 4.5),
    ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let y = 0;
    for (let i = 0; i < len; i++) {
      y += (R() * 2 - 1 - y) * 0.25;
      d[i] = y * Math.pow(1 - i / len, 2.6);
    }
  }
  const rev = ctx.createConvolver();
  rev.buffer = ir;
  const revIn = ctx.createGain();
  revIn.gain.value = 0.55;
  revIn.connect(rev);
  rev.connect(master);
  const dry = ctx.createGain();
  dry.connect(master);
  dry.connect(revIn);
  /* эхо для колокольчиков: ровно «точка» от доли, попеременно слева и справа */
  const dl = ctx.createDelay(2),
    dr = ctx.createDelay(2),
    fb = ctx.createGain(),
    mg = ctx.createChannelMerger(2),
    dIn = ctx.createGain();
  dl.delayTime.value = dr.delayTime.value = BEAT * 0.75;
  fb.gain.value = 0.38;
  dIn.gain.value = 0.5;
  dIn.connect(dl);
  dl.connect(dr);
  dr.connect(fb);
  fb.connect(dl);
  dl.connect(mg, 0, 0);
  dr.connect(mg, 0, 1);
  mg.connect(master);
  mg.connect(revIn);

  const pad = (t: number, f: number, dur: number, pan: number, prog: number) => {
    const g = ctx.createGain(),
      lp = ctx.createBiquadFilter(),
      p = ctx.createStereoPanner();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(600 + prog * 900, t);
    lp.frequency.linearRampToValueAtTime(1300 + prog * 1500, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 1.8);
    g.gain.setValueAtTime(0.05, t + dur - 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur + 2.6);
    p.pan.value = pan;
    (
      [
        ['triangle', -6, 1],
        ['sawtooth', 5, 0.35],
      ] as const
    ).forEach(([ty, ct, a]) => {
      const o = osc(),
        og = ctx.createGain();
      o.type = ty;
      o.frequency.value = f;
      o.detune.value = ct;
      og.gain.value = a;
      o.connect(og);
      og.connect(lp);
      o.start(t);
      o.stop(t + dur + 2.7);
    });
    lp.connect(g);
    g.connect(p);
    p.connect(dry);
  };
  const sub = (t: number, m: number, dur: number) =>
    (
      [
        [m, 0.2, 'sine'],
        [m + 12, 0.05, 'triangle'],
      ] as const
    ).forEach(([n, a, ty]) => {
      const o = osc(),
        g = ctx.createGain();
      o.type = ty;
      o.frequency.value = m2f(n);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a, t + 0.9);
      g.gain.setValueAtTime(a, t + dur - 0.4);
      g.gain.linearRampToValueAtTime(0, t + dur + 1.4);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + dur + 1.5);
    });
  const bell = (t: number, m: number, v: number, pan: number) => {
    /* «стеклянный» колокольчик: частотная модуляция с быстрым затуханием */
    const f = m2f(m),
      c = osc(),
      md = osc(),
      mgn = ctx.createGain(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner();
    c.frequency.value = f;
    md.frequency.value = f * 3.5;
    mgn.gain.setValueAtTime(f * 1.2 * v, t);
    mgn.gain.exponentialRampToValueAtTime(0.01, t + 1.2);
    md.connect(mgn);
    mgn.connect(c.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09 * v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 2.6);
    p.pan.value = pan;
    c.connect(g);
    g.connect(p);
    p.connect(dry);
    p.connect(dIn);
    c.start(t);
    md.start(t);
    c.stop(t + 2.7);
    md.stop(t + 2.7);
  };
  const thump = (t: number, v: number) => {
    const o = osc(),
      g = ctx.createGain();
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    g.gain.setValueAtTime(0.22 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.55);
  };

  for (const e of events) {
    const t = Math.max(0, t0 + e.t);
    if (e.type === 'pad') pad(t, m2f(e.midi), e.dur, e.pan, e.vel);
    else if (e.type === 'sub') sub(t, e.midi, e.dur);
    else if (e.type === 'pulse') thump(t, e.vel);
    else bell(t, e.midi, e.vel, e.pan);
  }
  return () => {
    for (const o of sources) {
      o.stop();
      o.disconnect();
    }
    fb.disconnect();
    comp.disconnect();
    rev.disconnect();
  };
}
