import { makeRng } from '../core/rng';
import type { AudioEngine } from './engine';
import { choir, fmBass, hat, kick, metal, noiseHit, saws, snare, tom } from './synths';

export type TrackId = 'title' | 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 'names';
export type Section = 'intro' | 'loop' | 'boss';
type Style = 'synthwave' | 'rock' | 'industrial' | 'epic' | 'dark' | 'dnb' | 'finale' | 'groove';
interface TrackDef { bpm: number; root: number; minor: boolean; prog: number[]; boss: number[]; style: Style; seed: number }

/** Per-stage tracks (brief section 12). Root is a MIDI note; prog/boss are scale degrees (0-based) per bar. */
export const TRACKS: Record<TrackId, TrackDef> = {
  title: { bpm: 100, root: 45, minor: true, prog: [0, 5, 3, 4, 0, 5, 3, 6], boss: [0, 5, 3, 4, 0, 5, 3, 6], style: 'synthwave', seed: 11 },
  s1: { bpm: 140, root: 40, minor: true, prog: [0, 5, 6, 4, 0, 5, 6, 4], boss: [0, 0, 1, 1, 5, 5, 4, 4], style: 'rock', seed: 21 },
  s2: { bpm: 128, root: 41, minor: true, prog: [0, 0, 5, 5, 3, 3, 4, 4], boss: [0, 1, 0, 1, 5, 4, 5, 4], style: 'industrial', seed: 31 },
  s3: { bpm: 150, root: 38, minor: true, prog: [0, 5, 2, 6, 0, 5, 3, 4], boss: [0, 0, 5, 5, 6, 6, 4, 4], style: 'epic', seed: 41 },
  s4: { bpm: 118, root: 36, minor: true, prog: [0, 0, 1, 0, 5, 5, 4, 1], boss: [0, 1, 0, 1, 4, 5, 4, 1], style: 'dark', seed: 51 },
  s5: { bpm: 172, root: 43, minor: true, prog: [0, 5, 3, 4, 0, 5, 3, 4], boss: [0, 1, 5, 4, 0, 1, 5, 4], style: 'dnb', seed: 61 },
  s6: { bpm: 160, root: 38, minor: true, prog: [0, 5, 3, 4, 0, 5, 6, 4], boss: [0, 1, 5, 4, 3, 1, 4, 4], style: 'finale', seed: 71 },
  names: { bpm: 96, root: 48, minor: false, prog: [0, 5, 3, 4, 0, 5, 1, 4], boss: [0, 5, 3, 4, 0, 5, 1, 4], style: 'groove', seed: 81 },
};
const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DRUMS: Record<Style, { k: string; s: string; h: string }> = {
  synthwave: { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.' },
  rock: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  industrial: { k: 'x...x...x...x...', s: '....x..x....x...', h: '.xx..xx..xx..xx.' },
  epic: { k: 'x..x..x...x..x..', s: '....x.......x..x', h: 'x...x...x...x...' },
  dark: { k: 'x.....x...x.....', s: '........x.......', h: '..x...x...x..xx.' },
  dnb: { k: 'x.........x.....', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx' },
  finale: { k: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' },
  groove: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
};
const BASS: Record<Style, string> = {
  synthwave: 'x.x.x.x.x.x.x.x.', rock: 'x.xxx.xxx.xxx.xx', industrial: 'x..x..x.x..x..x.', epic: 'x...x...x...x...',
  dark: 'x..x..x...x..x..', dnb: 'x.........x..x..', finale: 'x.xxx.xxx.xxx.xx', groove: 'x..x..x.x..x.x..',
};

/** One playing track with its own gain for crossfades. Notes are scheduled ahead on the audio clock. */
class Player {
  readonly out: GainNode; private step = 0; private next = 0; private bar = 0; section: Section; private pending: Section | null = null;
  private lead: number[]; stopped = false;
  constructor(private e: AudioEngine, readonly id: TrackId, section: Section, start: number) {
    this.out = e.ctx!.createGain(); this.out.gain.value = 0; this.out.connect(e.music);
    this.section = section; this.next = start;
    // a 2-bar motif of 16 eighth notes from the scale, seeded per track (-1 = rest)
    const r = makeRng(TRACKS[id].seed); this.lead = [];
    let deg = 4; for (let i = 0; i < 16; i++) { if (r() < 0.28) { this.lead.push(-1); continue; } deg = Math.max(0, Math.min(11, deg + Math.round((r() - 0.5) * 4))); this.lead.push(deg); }
  }
  get def() { return TRACKS[this.id]; }
  queue(s: Section) { if (s !== this.section) this.pending = s; }
  private note(deg: number, oct = 0) { const d = this.def, sc = d.minor ? MINOR : MAJOR; const o = Math.floor(deg / 7); return d.root + sc[((deg % 7) + 7) % 7] + 12 * (o + oct); }

  schedule(until: number) {
    const sp = 60 / this.def.bpm / 4; // 16th note
    while (this.next < until && !this.stopped) {
      if (this.step % 16 === 0) {
        if (this.pending && (this.section === 'intro' || this.bar % 2 === 0)) { this.section = this.pending; this.pending = null; this.bar = 0; }
        if (this.section === 'intro' && this.bar >= 4) { this.section = 'loop'; this.bar = 0; }
      }
      this.play(this.next, this.step % 16, sp);
      this.next += sp; this.step++;
      if (this.step % 16 === 0) this.bar++;
    }
  }

  private play(t: number, i: number, sp: number) {
    const e = this.e, d = this.def, out = this.out, st = d.style;
    const boss = this.section === 'boss', intro = this.section === 'intro';
    const prog = boss ? d.boss : d.prog; const chord = prog[this.bar % prog.length];
    const half = boss && this.bar % 8 < 2; // half-time drop, then full
    const dr = DRUMS[st];
    // ---- drums
    if (!intro || (this.bar >= 2 && st !== 'synthwave')) {
      const k = half ? i === 0 : dr.k[i] === 'x';
      const s = half ? i === 8 : dr.s[i] === 'x';
      if (k) { kick(e, out, t, 0.85, st === 'epic' || st === 'finale' || boss); e.pump(t, st === 'synthwave' || st === 'groove' ? 0.25 : 0.42); }
      if (s) snare(e, out, t, st === 'epic' || st === 'finale' ? 0.55 : 0.42, st === 'epic' || boss);
      if (!half && dr.h[i] === 'x') hat(e, out, t, i % 8 === 6 && st !== 'dnb', st === 'finale' ? 0.08 : 0.12);
      if (st === 'industrial' && (i === 3 || i === 11)) metal(e, out, t);
      if ((st === 'epic' || st === 'finale' || boss) && this.bar % 4 === 3 && i >= 12) tom(e, out, t, 45 - (i - 12) * 3, 0.5);
      if (st === 'dnb' && !half && i === 7) snare(e, out, t, 0.18);
    }
    // ---- bass
    if (BASS[st][i] === 'x' && !(intro && this.bar < 1)) {
      const n = this.note(chord, -1) + (boss && i % 4 === 2 ? 12 : 0);
      fmBass(e, out, t, n, sp * (st === 'epic' ? 3.5 : 1.6), { index: st === 'dark' ? 3.2 : st === 'industrial' ? 4 : 2, cutoff: intro ? 400 : st === 'dark' ? 700 : 1200, gain: 0.3 });
    }
    // ---- pads / chords on the bar
    if (i === 0) {
      const len = sp * 16;
      const tones = [this.note(chord), this.note(chord + 2), this.note(chord + 4)];
      if (st === 'finale' || st === 'epic') for (const n of tones) choir(e, out, t, n + 12, len, 0.05);
      else for (const n of tones) saws(e, out, t, n + 12, len, { voices: 3, detune: 14, cutoff: intro ? 700 : st === 'dark' ? 900 : 1800, a: st === 'dark' || st === 'synthwave' ? 0.8 : 0.05, r: 0.8, s: 0.8, gain: st === 'rock' ? 0.06 : 0.09, send: 0.5 });
      if (boss && this.bar % 2 === 1) saws(e, out, t, this.note(chord) + 13, sp * 2, { voices: 2, cutoff: 3000, gain: 0.12, send: 0.3 }); // tension stab (b2)
      if (st === 'dark' && this.bar % 2 === 0) noiseHit(e, out, t, { type: 'bandpass', freq: 600, q: 6, decay: 1.6, gain: 0.08, sweep: 3, send: 0.8 });
    }
    // ---- lead / arp
    if (!intro && i % 2 === 0 && !half) {
      if (st === 'rock' || st === 'synthwave' || st === 'groove' || st === 'finale' || st === 'dnb') {
        const m = this.lead[((this.bar % 2) * 8 + i / 2) % 16];
        if (m >= 0 && (st !== 'dnb' || i % 4 === 0)) saws(e, out, t, this.note(chord + m, st === 'groove' ? 1 : 1), sp * 1.8, { voices: 2, detune: 8, cutoff: 2600, filterEnv: 2400, a: 0.005, s: 0.6, r: 0.18, gain: st === 'rock' ? 0.14 : 0.1, send: 0.35, type: st === 'groove' ? 'square' : 'sawtooth' });
      } else if (st === 'industrial' || st === 'epic' || st === 'dark') {
        const arp = [0, 2, 4, 7, 4, 2]; const n = this.note(chord + arp[(i / 2) % arp.length], st === 'dark' ? 0 : 1);
        saws(e, out, t, n, sp * 1.2, { voices: 1, type: st === 'dark' ? 'triangle' : 'square', cutoff: st === 'dark' ? 1400 : 2200, filterEnv: 1500, a: 0.003, s: 0.3, r: 0.1, gain: 0.07, send: 0.4 });
      }
    }
  }
}

/** Sequencer with crossfades: setTrack swaps players, setSection switches intro/loop/boss on the next bar. */
export class Music {
  private cur: Player | null = null; private old: Player[] = [];
  constructor(private e: AudioEngine) {}
  get track() { return this.cur?.id ?? null; }
  get section() { return this.cur?.section ?? null; }

  play(id: TrackId, section: Section = 'intro') {
    const ctx = this.e.ctx; if (!ctx) { this.want = [id, section]; return; }
    if (this.cur?.id === id) { this.cur.queue(section); return; }
    const t = ctx.currentTime;
    if (this.cur) { const o = this.cur; o.out.gain.cancelScheduledValues(t); o.out.gain.setTargetAtTime(0, t, 0.4); this.old.push(o); }
    const p = new Player(this.e, id, section, t + 0.08);
    p.out.gain.setTargetAtTime(1, t, 0.35);
    this.cur = p;
  }
  setSection(s: Section) { this.cur?.queue(s); }
  private want: [TrackId, Section] | null = null;
  /** Offline render helper: schedule everything up to `until` seconds. */
  scheduleAll(until: number) { this.cur?.schedule(until); }
  /** Call every frame: schedules ~150 ms ahead and retires faded players. */
  tick() {
    const ctx = this.e.ctx; if (!ctx) return;
    if (this.want) { const [i, s] = this.want; this.want = null; this.play(i, s); }
    const until = ctx.currentTime + 0.15;
    this.cur?.schedule(until);
    for (const o of this.old) { if (o.out.gain.value < 0.01) { o.stopped = true; o.out.disconnect(); } else o.schedule(until); }
    this.old = this.old.filter((o) => !o.stopped);
  }
}
