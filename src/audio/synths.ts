import { midiHz, type AudioEngine } from './engine';

/** Small subtractive/FM voices. Each call schedules one note at time t into `out`. */
export function env(g: GainNode, t: number, a: number, d: number, s: number, r: number, len: number, peak = 1) {
  const p = g.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a);
  p.setTargetAtTime(peak * s, t + a, d / 3); p.setTargetAtTime(0.0001, t + Math.max(a, len), r / 4);
}

/** Detuned saw stack through a lowpass: pads, leads, stabs. */
export function saws(e: AudioEngine, out: AudioNode, t: number, midi: number, len: number, o: { voices?: number; detune?: number; cutoff?: number; q?: number; filterEnv?: number; a?: number; d?: number; s?: number; r?: number; gain?: number; type?: OscillatorType; send?: number } = {}) {
  const ctx = e.ctx!; const v = o.voices ?? 3; const g = ctx.createGain(); const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.Q.value = o.q ?? 0.8; const c = o.cutoff ?? 2400;
  f.frequency.setValueAtTime(c, t);
  if (o.filterEnv) { f.frequency.setValueAtTime(c, t); f.frequency.linearRampToValueAtTime(c + o.filterEnv, t + 0.02); f.frequency.setTargetAtTime(c, t + 0.02, 0.12); }
  for (let i = 0; i < v; i++) {
    const osc = ctx.createOscillator(); osc.type = o.type ?? 'sawtooth'; osc.frequency.value = midiHz(midi);
    osc.detune.value = (i - (v - 1) / 2) * (o.detune ?? 12);
    osc.connect(f); osc.start(t); osc.stop(t + len + (o.r ?? 0.3) + 0.1);
  }
  f.connect(g); g.connect(out);
  if (o.send) { const s = ctx.createGain(); s.gain.value = o.send; g.connect(s); s.connect(e.musicReverb); }
  env(g, t, o.a ?? 0.01, o.d ?? 0.2, o.s ?? 0.7, o.r ?? 0.3, len, (o.gain ?? 0.2) / Math.sqrt(v));
}

/** 2-operator FM bass. */
export function fmBass(e: AudioEngine, out: AudioNode, t: number, midi: number, len: number, o: { index?: number; ratio?: number; gain?: number; cutoff?: number } = {}) {
  const ctx = e.ctx!; const hz = midiHz(midi);
  const car = ctx.createOscillator(); car.type = 'sine'; car.frequency.value = hz;
  const mod = ctx.createOscillator(); mod.frequency.value = hz * (o.ratio ?? 1);
  const mg = ctx.createGain(); const idx = (o.index ?? 2.2) * hz;
  mg.gain.setValueAtTime(idx, t); mg.gain.setTargetAtTime(idx * 0.25, t, 0.08);
  mod.connect(mg); mg.connect(car.frequency);
  const sq = ctx.createOscillator(); sq.type = 'square'; sq.frequency.value = hz / 2; const sg = ctx.createGain(); sg.gain.value = 0.18; sq.connect(sg);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cutoff ?? 900;
  const g = ctx.createGain(); car.connect(f); sg.connect(f); f.connect(g); g.connect(out);
  env(g, t, 0.005, 0.15, 0.6, 0.08, len, o.gain ?? 0.34);
  for (const x of [car, mod, sq]) { x.start(t); x.stop(t + len + 0.2); }
}

export function kick(e: AudioEngine, out: AudioNode, t: number, gain = 0.9, big = false) {
  const ctx = e.ctx!; const o = ctx.createOscillator(); const g = ctx.createGain();
  o.frequency.setValueAtTime(big ? 120 : 150, t); o.frequency.exponentialRampToValueAtTime(big ? 38 : 46, t + (big ? 0.2 : 0.12));
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.5 : 0.32));
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.55);
  const c = ctx.createBufferSource(); c.buffer = e.noise; const cf = ctx.createBiquadFilter(); cf.type = 'highpass'; cf.frequency.value = 3000; const cg = ctx.createGain();
  cg.gain.setValueAtTime(gain * 0.25, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.012); c.connect(cf); cf.connect(cg); cg.connect(out); c.start(t, Math.random()); c.stop(t + 0.03);
}

export function noiseHit(e: AudioEngine, out: AudioNode, t: number, o: { type?: BiquadFilterType; freq?: number; q?: number; decay?: number; gain?: number; sweep?: number; send?: number }) {
  const ctx = e.ctx!; const src = ctx.createBufferSource(); src.buffer = e.noise;
  const f = ctx.createBiquadFilter(); f.type = o.type ?? 'bandpass'; f.frequency.setValueAtTime(o.freq ?? 1800, t); f.Q.value = o.q ?? 0.9;
  if (o.sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, (o.freq ?? 1800) * o.sweep), t + (o.decay ?? 0.2));
  const g = ctx.createGain(); g.gain.setValueAtTime(o.gain ?? 0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + (o.decay ?? 0.2));
  src.connect(f); f.connect(g); g.connect(out);
  if (o.send) { const s = ctx.createGain(); s.gain.value = o.send; g.connect(s); s.connect(e.musicReverb); }
  src.start(t, Math.random() * 1.5); src.stop(t + (o.decay ?? 0.2) + 0.05);
}

export function snare(e: AudioEngine, out: AudioNode, t: number, gain = 0.5, big = false) {
  noiseHit(e, out, t, { type: 'bandpass', freq: big ? 1400 : 2200, q: 0.7, decay: big ? 0.34 : 0.18, gain, send: big ? 0.5 : 0.25 });
  const ctx = e.ctx!; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain * 0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15);
}
export const hat = (e: AudioEngine, out: AudioNode, t: number, open = false, gain = 0.16) => noiseHit(e, out, t, { type: 'highpass', freq: 7500, q: 0.5, decay: open ? 0.22 : 0.045, gain });
export function tom(e: AudioEngine, out: AudioNode, t: number, midi: number, gain = 0.6) {
  const ctx = e.ctx!; const o = ctx.createOscillator(); const g = ctx.createGain(); const hz = midiHz(midi);
  o.frequency.setValueAtTime(hz * 1.6, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.1);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.connect(g); g.connect(out);
  const s = ctx.createGain(); s.gain.value = 0.4; g.connect(s); s.connect(e.musicReverb); o.start(t); o.stop(t + 0.55);
}
/** Metallic industrial hit: ring-modulated squares. */
export function metal(e: AudioEngine, out: AudioNode, t: number, gain = 0.18) {
  const ctx = e.ctx!; const g = ctx.createGain(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 3;
  for (const hz of [317, 541, 829]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = hz; o.connect(f); o.start(t); o.stop(t + 0.2); }
  f.connect(g); g.connect(out); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
}
/** Choir-like pad: saws through vowel formant bandpasses. */
export function choir(e: AudioEngine, out: AudioNode, t: number, midi: number, len: number, gain = 0.12) {
  const ctx = e.ctx!; const g = ctx.createGain(); const mix = ctx.createGain(); mix.gain.value = 1;
  for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(midi); o.detune.value = (i - 1) * 9; o.connect(mix); o.start(t); o.stop(t + len + 1.2); }
  for (const [fr, q, a] of [[730, 8, 1], [1090, 9, 0.6], [2440, 10, 0.3]] as const) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q; const ag = ctx.createGain(); ag.gain.value = a;
    mix.connect(bp); bp.connect(ag); ag.connect(g);
  }
  g.connect(out); const s = ctx.createGain(); s.gain.value = 0.8; g.connect(s); s.connect(e.musicReverb);
  env(g, t, 0.6, 0.5, 0.85, 1.0, len, gain * 3);
}
