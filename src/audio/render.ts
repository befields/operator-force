import { AudioEngine } from './engine';
import { Music, type Section, type TrackId } from './music';
import { Sfx, type SfxName } from './sfx';

/** Renders a music section (or a list of SFX) offline to 16-bit WAV bytes. Used by tests and docs, never at runtime. */
export async function renderWav(what: { track?: TrackId; section?: Section; sfx?: SfxName[] }, seconds: number): Promise<Uint8Array> {
  const rate = 32000; const ctx = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
  const e = new AudioEngine(); e.build(ctx); e.setVolumes(0.9, true, true);
  if (what.track) { const m = new Music(e); m.play(what.track, what.section ?? 'loop'); m.tick(); m.scheduleAll(seconds); }
  if (what.sfx) { const s = new Sfx(e); for (const n of what.sfx) s.play(n); }
  const buf = await ctx.startRendering();
  const n = buf.length, out = new DataView(new ArrayBuffer(44 + n * 4));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return new Uint8Array(out.buffer);
}
