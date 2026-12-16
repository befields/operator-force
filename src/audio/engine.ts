/**
 * Web Audio engine: master -> compressor -> destination, with separate music and
 * SFX buses, a convolution reverb built from a generated impulse, and a sidechain-
 * style duck on the music bus driven by the kick. No samples, no network: every
 * sound is synthesized. The context starts on the first user gesture.
 */
export class AudioEngine {
  ctx: BaseAudioContext | null = null;
  master!: GainNode; music!: GainNode; sfx!: GainNode; duck!: GainNode;
  reverb!: ConvolverNode; reverbSend!: GainNode; musicReverb!: GainNode;
  noise!: AudioBuffer;
  private vol = 0.8; private musicOn = true; private sfxOn = true;
  onStart: (() => void) | null = null;

  /** Call from a user gesture (keydown, pointerdown, gamepad button). Safe to call repeatedly. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && this.ctx instanceof AudioContext) void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    let ctx: AudioContext;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    this.build(ctx);
  }
  /** Wire the graph on any context (live, or offline for test renders). */
  build(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master = ctx.createGain(); this.master.connect(comp); comp.connect(ctx.destination);
    this.music = ctx.createGain(); this.duck = ctx.createGain(); this.music.connect(this.duck); this.duck.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this.impulse(2.6, 2.4);
    const rv = ctx.createGain(); rv.gain.value = 0.9; this.reverb.connect(rv); rv.connect(this.master);
    this.reverbSend = ctx.createGain(); this.reverbSend.gain.value = 0.22; this.sfx.connect(this.reverbSend); this.reverbSend.connect(this.reverb);
    this.musicReverb = ctx.createGain(); this.musicReverb.gain.value = 1; this.musicReverb.connect(this.reverb);
    this.noise = this.makeNoise(2);
    this.apply();
    this.onStart?.();
  }

  setVolumes(volume: number, music: boolean, sfx: boolean) { this.vol = volume; this.musicOn = music; this.sfxOn = sfx; this.apply(); }
  private apply() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol * 0.9, t, 0.05);
    this.music.gain.setTargetAtTime(this.musicOn ? 0.45 : 0, t, 0.08);
    this.sfx.gain.setTargetAtTime(this.sfxOn ? 1.0 : 0, t, 0.05);
  }
  get sfxEnabled() { return this.sfxOn && !!this.ctx; }
  get now() { return this.ctx?.currentTime ?? 0; }

  /** Stereo exponential-decay noise impulse for the convolver. */
  private impulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!; const n = Math.floor(ctx.sampleRate * seconds); const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  private makeNoise(seconds: number): AudioBuffer {
    const ctx = this.ctx!; const n = Math.floor(ctx.sampleRate * seconds); const b = ctx.createBuffer(1, n, ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  /** Sidechain-style pump: dip the music bus on each kick. */
  pump(t: number, depth = 0.45) {
    const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(1 - depth, t); g.linearRampToValueAtTime(1, t + 0.22);
  }
}

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
