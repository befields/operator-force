import type { AudioEngine } from './engine';
import { midiHz } from './engine';
import { env, noiseHit } from './synths';

export type SfxName =
  | 'shot' | 'shot2' | 'laser' | 'missile' | 'pod' | 'beam' | 'chargeFull' | 'attach' | 'launch'
  | 'pickupP' | 'pickupB' | 'pickupGold' | 'pickupCrystal' | 'pickupBit' | 'pickupMissile' | 'pickupSpeed' | 'pickupCapsule' | 'pickupPow'
  | 'tip' | 'bomb' | 'explodeS' | 'explodeM' | 'explodeL' | 'hit' | 'siren' | 'medal' | 'tally' | 'select' | 'confirm' | 'debriefOk' | 'debriefNo';

/** Per-name voice limits (how many may overlap) and minimum spacing in seconds. */
const LIMIT: Partial<Record<SfxName, [number, number]>> = {
  shot: [3, 0.05], shot2: [3, 0.05], laser: [3, 0.06], missile: [2, 0.12], pod: [2, 0.08], explodeS: [4, 0.04], explodeM: [3, 0.06], explodeL: [2, 0.2], tally: [2, 0.03], hit: [1, 0.3], siren: [1, 2],
};

/** Synthesized sound effects with a per-name concurrency cap. */
export class Sfx {
  private live = new Map<SfxName, number[]>();
  private charge: { o: OscillatorNode; g: GainNode } | null = null;
  constructor(private e: AudioEngine) {}

  private allow(n: SfxName, dur: number): boolean {
    const t = this.e.now; const [max, gap] = LIMIT[n] ?? [3, 0.03];
    const ends = (this.live.get(n) ?? []).filter((x) => x > t);
    if (ends.length >= max) return false;
    if (ends.length && t - (ends[ends.length - 1] - dur) < gap) return false;
    ends.push(t + dur); this.live.set(n, ends); return true;
  }
  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number, delay = 0) {
    const ctx = this.e.ctx!; const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t + delay); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + delay + dur);
    g.gain.setValueAtTime(0.0001, t + delay); g.gain.linearRampToValueAtTime(gain, t + delay + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
    o.connect(g); g.connect(this.e.sfx); o.start(t + delay); o.stop(t + delay + dur + 0.02);
  }
  private arp(t: number, notes: number[], step: number, type: OscillatorType = 'triangle', gain = 0.16) { notes.forEach((m, i) => this.tone(t, type, midiHz(m), midiHz(m) * 1.01, step * 1.8, gain, i * step)); }

  play(n: SfxName) {
    if (!this.e.sfxEnabled) return;
    const t = this.e.now, out = this.e.sfx;
    const dur = n.startsWith('explode') ? 0.8 : n === 'siren' ? 2 : 0.25;
    if (!this.allow(n, dur)) return;
    switch (n) {
      case 'shot': this.tone(t, 'square', 1400, 500, 0.06, 0.08); break;
      case 'shot2': this.tone(t, 'square', 1100, 420, 0.06, 0.08); break;
      case 'laser': this.tone(t, 'sawtooth', 2400, 900, 0.12, 0.08); this.tone(t, 'sine', 3600, 1800, 0.1, 0.05); break;
      case 'missile': noiseHit(this.e, out, t, { type: 'bandpass', freq: 900, q: 2, decay: 0.25, gain: 0.35, sweep: 2.5 }); break;
      case 'pod': this.tone(t, 'triangle', 900, 600, 0.07, 0.05); break;
      case 'beam': this.tone(t, 'sawtooth', 180, 60, 0.9, 0.12); noiseHit(this.e, out, t, { type: 'lowpass', freq: 3000, decay: 0.9, gain: 0.3, sweep: 0.2 }); this.tone(t, 'sine', 880, 440, 0.5, 0.1); break;
      case 'chargeFull': this.arp(t, [84, 88, 91], 0.04, 'sine', 0.12); break;
      case 'attach': this.tone(t, 'square', 300, 600, 0.08, 0.08); this.tone(t, 'square', 600, 900, 0.06, 0.06, 0.06); break;
      case 'launch': this.tone(t, 'sawtooth', 600, 150, 0.25, 0.09); break;
      case 'pickupP': this.arp(t, [72, 76, 79, 84], 0.05); break;
      case 'pickupB': this.arp(t, [67, 72, 79], 0.06, 'square', 0.08); break;
      case 'pickupGold': this.arp(t, [88, 91, 96], 0.04, 'sine', 0.14); break;
      case 'pickupCrystal': this.arp(t, [76, 83, 88, 95], 0.045, 'sine', 0.13); break;
      case 'pickupBit': this.arp(t, [70, 77], 0.07, 'triangle', 0.15); break;
      case 'pickupMissile': this.arp(t, [64, 71, 76], 0.05, 'sawtooth', 0.07); break;
      case 'pickupSpeed': this.tone(t, 'square', 400, 1600, 0.18, 0.07); break;
      case 'pickupCapsule': this.arp(t, [79, 84], 0.05, 'triangle', 0.14); break;
      case 'pickupPow': this.arp(t, [72, 79, 84, 91], 0.04, 'square', 0.07); break;
      case 'tip': this.arp(t, [91, 96], 0.09, 'sine', 0.08); break;
      case 'select': this.tone(t, 'triangle', 880, 880, 0.05, 0.08); break;
      case 'confirm': this.arp(t, [79, 86], 0.06, 'triangle', 0.12); break;
      case 'debriefOk': this.arp(t, [72, 76, 79, 84, 88], 0.07, 'triangle', 0.14); break;
      case 'debriefNo': this.tone(t, 'sawtooth', 220, 110, 0.35, 0.14); this.tone(t, 'square', 165, 98, 0.4, 0.06, 0.12); break;
      case 'bomb': noiseHit(this.e, out, t, { type: 'lowpass', freq: 1800, decay: 1.4, gain: 0.6, sweep: 0.05, send: 0.6 }); this.tone(t, 'sine', 90, 30, 1.0, 0.4); break;
      case 'explodeS': noiseHit(this.e, out, t, { type: 'lowpass', freq: 2400, decay: 0.3, gain: 0.22, sweep: 0.2 }); break;
      case 'explodeM': noiseHit(this.e, out, t, { type: 'lowpass', freq: 1800, decay: 0.6, gain: 0.35, sweep: 0.1 }); this.tone(t, 'sine', 120, 40, 0.4, 0.2); break;
      case 'explodeL': noiseHit(this.e, out, t, { type: 'lowpass', freq: 1400, decay: 1.8, gain: 0.55, sweep: 0.05, send: 0.7 }); this.tone(t, 'sine', 80, 25, 1.4, 0.45); break;
      case 'hit': noiseHit(this.e, out, t, { type: 'bandpass', freq: 600, q: 1.5, decay: 0.5, gain: 0.4 }); this.tone(t, 'square', 300, 50, 0.5, 0.12); break;
      case 'siren': for (let i = 0; i < 4; i++) { this.tone(t, 'sawtooth', 520, 780, 0.24, 0.11, i * 0.5); this.tone(t, 'sawtooth', 780, 520, 0.24, 0.11, i * 0.5 + 0.25); } break;
      case 'medal': this.arp(t, [84, 91, 96, 103], 0.06, 'sine', 0.12); break;
      case 'tally': this.tone(t, 'square', 1760, 1760, 0.025, 0.03); break;
    }
  }

  /** Charge build-up: a rising tone while level 0..1 is > 0; silent at 0. */
  chargeLevel(v: number) {
    const ctx = this.e.ctx; if (!ctx || !this.e.sfxEnabled) { this.stopCharge(); return; }
    if (v <= 0.02) { this.stopCharge(); return; }
    if (!this.charge) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; const g = ctx.createGain(); g.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800; o.connect(f); f.connect(g); g.connect(this.e.sfx); o.start();
      this.charge = { o, g };
    }
    const t = ctx.currentTime; this.charge.o.frequency.setTargetAtTime(110 + v * 440, t, 0.05); this.charge.g.gain.setTargetAtTime(0.03 + v * 0.05, t, 0.05);
  }
  private stopCharge() { if (!this.charge) return; const { o, g } = this.charge; this.charge = null; const t = this.e.now; g.gain.setTargetAtTime(0, t, 0.03); o.stop(t + 0.2); }
}
void env;
