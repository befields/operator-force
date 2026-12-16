/**
 * High scores: validation, tamper-evident checksum, top-20 tables per mode,
 * JSON export and validated import. Pure logic plus a thin storage layer.
 * No network code: export/import is a local file only.
 */
import { getItem, setItem, storageAvailable } from '../core/storage';

export type RunMode = 'booth' | 'full';
export interface ScoreKits { [kit: string]: number }
export interface ScoreRecord { v: 1; mode: RunMode; name: string; score: number; stage: number; medals: number; date: string; kits: ScoreKits; check: string }

export const NAME_MIN = 3, NAME_MAX = 10, TABLE_SIZE = 20, IMPORT_MAX_BYTES = 256 * 1024, SCORE_MAX = 99_999_999;
const NAME_RE = /^[A-Z0-9 -]{3,10}$/;
const KEY = 'of.scores.v1';
const KIT_IDS = new Set(['wingman', 'meter', 'uptime', 'pod', 'fullstack']);

/** Upper-cases and strips everything outside A-Z, 0-9, space and dash; collapses spaces; trims to 10. */
export function sanitizeName(raw: string): string {
  return String(raw).toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/ {2,}/g, ' ').slice(0, NAME_MAX);
}
export function validName(name: unknown): name is string {
  return typeof name === 'string' && NAME_RE.test(name) && name.trim().length >= NAME_MIN;
}

/** FNV-1a 32-bit over a canonical string of the other fields. Tamper-evident only, not secure. */
export function checksum(r: Omit<ScoreRecord, 'check'>): string {
  const kits = Object.keys(r.kits).sort().map((k) => `${k}:${r.kits[k]}`).join(',');
  const s = `of|${r.v}|${r.mode}|${r.name}|${r.score}|${r.stage}|${r.medals}|${r.date}|${kits}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function makeRecord(mode: RunMode, name: string, score: number, stage: number, medals: number, kits: ScoreKits, date = new Date()): ScoreRecord {
  const base = { v: 1 as const, mode, name: sanitizeName(name), score: Math.max(0, Math.min(SCORE_MAX, Math.floor(score))), stage, medals, date: date.toISOString().slice(0, 10), kits: { ...kits } };
  return { ...base, check: checksum(base) };
}

const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;

/** Strict validation of one record from an untrusted source. */
export function validRecord(x: unknown): x is ScoreRecord {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const r = x as Record<string, unknown>;
  const allowed = new Set(['v', 'mode', 'name', 'score', 'stage', 'medals', 'date', 'kits', 'check']);
  if (Object.keys(r).some((k) => !allowed.has(k))) return false;
  if (r.v !== 1 || (r.mode !== 'booth' && r.mode !== 'full')) return false;
  if (!validName(r.name) || sanitizeName(r.name) !== r.name) return false;
  if (!isInt(r.score, 0, SCORE_MAX) || !isInt(r.stage, 1, 6) || !isInt(r.medals, 0, 999)) return false;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return false;
  if (!r.kits || typeof r.kits !== 'object' || Array.isArray(r.kits)) return false;
  const kits = r.kits as Record<string, unknown>;
  if (Object.keys(kits).length > 5 || Object.entries(kits).some(([k, v]) => !KIT_IDS.has(k) || !isInt(v, 0, 9))) return false;
  if (typeof r.check !== 'string' || !/^[0-9a-f]{8}$/.test(r.check)) return false;
  const { check, ...rest } = r as unknown as ScoreRecord;
  return checksum(rest) === check;
}

export interface Tables { booth: ScoreRecord[]; full: ScoreRecord[] }
const sortTable = (t: ScoreRecord[]) => t.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)).slice(0, TABLE_SIZE);

/** Would this score enter the top 20 for the mode? */
export function qualifies(t: Tables, mode: RunMode, score: number): boolean {
  const tab = t[mode]; return score > 0 && (tab.length < TABLE_SIZE || score > tab[tab.length - 1].score);
}
/** Inserts and returns the 0-based rank, or -1 if it did not place. */
export function insert(t: Tables, r: ScoreRecord): number {
  const tab = t[r.mode]; tab.push(r); t[r.mode] = sortTable(tab); return t[r.mode].indexOf(r);
}

export function emptyTables(): Tables { return { booth: [], full: [] }; }

/** Parses the export format; throws Error with a short reason on anything invalid. */
export function parseImport(text: string, byteLength = new Blob([text]).size): Tables {
  if (byteLength > IMPORT_MAX_BYTES) throw new Error('too-large');
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error('not-json'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('bad-shape');
  const d = data as Record<string, unknown>;
  if (d.format !== 'operator-force-scores' || d.v !== 1 || !Array.isArray(d.scores)) throw new Error('bad-shape');
  if (d.scores.length > TABLE_SIZE * 2) throw new Error('too-many');
  const out = emptyTables();
  for (const r of d.scores) { if (!validRecord(r)) throw new Error('bad-record'); out[r.mode].push(r); }
  out.booth = sortTable(out.booth); out.full = sortTable(out.full);
  return out;
}
export function exportJson(t: Tables): string {
  return JSON.stringify({ format: 'operator-force-scores', v: 1, exported: new Date().toISOString(), scores: [...t.booth, ...t.full] }, null, 2);
}
/** Merges imported tables into the current ones (dedupes identical records). */
export function merge(a: Tables, b: Tables): Tables {
  const out = emptyTables();
  for (const m of ['booth', 'full'] as const) {
    const seen = new Set<string>(); const all = [...a[m], ...b[m]].filter((r) => { const k = r.check + r.name + r.score; if (seen.has(k)) return false; seen.add(k); return true; });
    out[m] = sortTable(all);
  }
  return out;
}

// ---- persistence (every access is try/catch guarded inside storage.ts)
export function loadTables(): Tables {
  const raw = getItem(KEY); if (!raw) return emptyTables();
  try { return parseImport(raw, raw.length); } catch { return emptyTables(); }
}
export function saveTables(t: Tables) { setItem(KEY, exportJson(t)); }
export function persistent(): boolean { return storageAvailable(); }
