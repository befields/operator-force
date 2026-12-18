/** Admin settings, validated on load; unknown or bad values fall back to defaults. */
import { getItem, setItem } from '../core/storage';
import type { RunMode } from './scores';
import type { Difficulty } from '../game/tuning';
import { KEY_ACTIONS, KEY_CODE_RE, type KeyMap } from '../core/input';

export type Quality = 'auto' | 'high' | 'medium' | 'low';
export interface Settings { mode: RunMode; difficulty: Difficulty; attract: boolean; idle: number; music: boolean; sfx: boolean; volume: number; quality: Quality; kiosk: boolean; reduceFlash: boolean; colorblind: boolean; keys: KeyMap }
export const DEFAULTS: Settings = { mode: 'booth', difficulty: 'booth', attract: true, idle: 20, music: true, sfx: true, volume: 0.8, quality: 'auto', kiosk: false, reduceFlash: false, colorblind: false, keys: { p1: {}, p2: {} } };
const KEY = 'of.settings.v1';
const pick = <T,>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);

export function sanitizeSettings(x: unknown): Settings {
  const r = (x && typeof x === 'object' && !Array.isArray(x) ? x : {}) as Record<string, unknown>;
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  return {
    mode: pick(r.mode, ['booth', 'full'] as const, DEFAULTS.mode),
    difficulty: pick(r.difficulty, ['booth', 'normal', 'arcade'] as const, DEFAULTS.difficulty),
    attract: bool(r.attract, DEFAULTS.attract), idle: Math.round(num(r.idle, 10, 300, DEFAULTS.idle)),
    music: bool(r.music, DEFAULTS.music), sfx: bool(r.sfx, DEFAULTS.sfx), volume: num(r.volume, 0, 1, DEFAULTS.volume),
    quality: pick(r.quality, ['auto', 'high', 'medium', 'low'] as const, DEFAULTS.quality),
    kiosk: bool(r.kiosk, DEFAULTS.kiosk), reduceFlash: bool(r.reduceFlash, DEFAULTS.reduceFlash), colorblind: bool(r.colorblind, DEFAULTS.colorblind),
    keys: sanitizeKeys(r.keys),
  };
}
/** Remapped keys: only known actions, only allowed key codes, no key used twice. */
export function sanitizeKeys(x: unknown): KeyMap {
  const out: KeyMap = { p1: {}, p2: {} }; const used = new Set<string>();
  const r = (x && typeof x === 'object' && !Array.isArray(x) ? x : {}) as Record<string, unknown>;
  for (const pl of ['p1', 'p2'] as const) {
    const m = (r[pl] && typeof r[pl] === 'object' && !Array.isArray(r[pl]) ? r[pl] : {}) as Record<string, unknown>;
    for (const act of KEY_ACTIONS) { const c = m[act]; if (typeof c === 'string' && c.length <= 24 && KEY_CODE_RE.test(c) && !used.has(c)) { out[pl][act] = c; used.add(c); } }
  }
  return out;
}
export function loadSettings(): Settings {
  const raw = getItem(KEY); if (!raw) return { ...DEFAULTS };
  try { return sanitizeSettings(JSON.parse(raw)); } catch { return { ...DEFAULTS }; }
}
export function saveSettings(s: Settings) { setItem(KEY, JSON.stringify(sanitizeSettings(s))); }
