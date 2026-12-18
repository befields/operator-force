import { test, expect } from '@playwright/test';
import { sanitizeName, validName, makeRecord, validRecord, checksum, parseImport, exportJson, emptyTables, insert, qualifies, merge, TABLE_SIZE, IMPORT_MAX_BYTES } from '../../src/data/scores';
import { sanitizeSettings, DEFAULTS } from '../../src/data/settings';
import { blockWrites, getItem, setItem } from '../../src/core/storage';

test.describe('name rules', () => {
  test('sanitize keeps only A-Z 0-9 space dash, upper-cases, max 10', () => {
    expect(sanitizeName('ab<script>')).toBe('ABSCRIPT');
    expect(sanitizeName('  hat-bot  2026!!')).toBe(' HAT-BOT 2');
    expect(sanitizeName('é"\'`;{}')).toBe('');
  });
  test('valid names are 3-10 allowed chars', () => {
    for (const n of ['ABC', 'HAT-BOT 9', 'A1B2C3D4E5']) expect(validName(n)).toBe(true);
    for (const n of ['AB', '   ', 'abc', 'A<B>C', 'ABCDEFGHIJK', 3 as unknown as string]) expect(validName(n)).toBe(false);
  });
});

test.describe('records and tables', () => {
  const rec = (name: string, score: number, mode: 'booth' | 'full' = 'booth') => makeRecord(mode, name, score, 4, 2, { wingman: 1, pod: 1 }, new Date('2026-12-15'));
  test('checksum is stable and detects tampering', () => {
    const r = rec('HATBOT', 12345);
    expect(validRecord(r)).toBe(true);
    expect(validRecord({ ...r, score: 99999 })).toBe(false);
    expect(validRecord({ ...r, name: 'SILVER' })).toBe(false);
    const { check, ...rest } = r; expect(checksum(rest)).toBe(check);
  });
  test('rejects wrong types, ranges, extra fields', () => {
    const r = rec('HATBOT', 100);
    for (const bad of [{ ...r, v: 2 }, { ...r, mode: 'x' }, { ...r, score: -1 }, { ...r, score: 1.5 }, { ...r, stage: 9 }, { ...r, date: 'today' }, { ...r, kits: { evil: 1 } }, { ...r, extra: 1 }, null, [], 'str'])
      expect(validRecord(bad)).toBe(false);
  });
  test('top 20 per mode, sorted, qualification', () => {
    const t = emptyTables();
    for (let i = 1; i <= 25; i++) insert(t, rec('P' + String(i).padStart(2, '0'), i * 100));
    expect(t.booth.length).toBe(TABLE_SIZE); expect(t.booth[0].score).toBe(2500); expect(t.full.length).toBe(0);
    expect(qualifies(t, 'booth', 500)).toBe(false); expect(qualifies(t, 'booth', 700)).toBe(true); expect(qualifies(t, 'full', 1)).toBe(true);
    expect(qualifies(t, 'full', 0)).toBe(false);
  });
  test('export -> import round trip and merge dedupes', () => {
    const t = emptyTables(); insert(t, rec('AAA', 300)); insert(t, rec('BBB', 200, 'full'));
    const back = parseImport(exportJson(t));
    expect(back.booth[0].name).toBe('AAA'); expect(back.full[0].name).toBe('BBB');
    expect(merge(t, back).booth.length).toBe(1);
  });
});

test.describe('import rejects malformed, oversized and tampered files', () => {
  const good = () => { const t = emptyTables(); insert(t, makeRecord('booth', 'HATBOT', 5000, 4, 0, { pod: 1 })); return exportJson(t); };
  test('malformed', () => {
    for (const s of ['', '{', 'null', '[]', '{"format":"x","v":1,"scores":[]}', '{"format":"operator-force-scores","v":1,"scores":{}}'])
      expect(() => parseImport(s)).toThrow();
  });
  test('oversized', () => {
    expect(() => parseImport(good(), IMPORT_MAX_BYTES + 1)).toThrow('too-large');
    const big = JSON.stringify({ format: 'operator-force-scores', v: 1, pad: 'x'.repeat(IMPORT_MAX_BYTES), scores: [] });
    expect(() => parseImport(big)).toThrow('too-large');
  });
  test('tampered score, name with markup, too many records', () => {
    const d = JSON.parse(good()); d.scores[0].score = 99999999; expect(() => parseImport(JSON.stringify(d))).toThrow('bad-record');
    const e = JSON.parse(good()); e.scores[0].name = '<img src=x>'; expect(() => parseImport(JSON.stringify(e))).toThrow('bad-record');
    const f = JSON.parse(good()); f.scores = Array(41).fill(f.scores[0]); expect(() => parseImport(JSON.stringify(f))).toThrow('too-many');
  });
  test('valid file imports', () => { expect(parseImport(good()).booth.length).toBe(1); });
});

test('settings are sanitized', () => {
  expect(sanitizeSettings({ difficulty: 'godlike', idle: 99999, volume: 7, kiosk: 'yes', mode: 'full' })).toEqual({ ...DEFAULTS, idle: 300, volume: 1, mode: 'full' });
  expect(sanitizeSettings(null)).toEqual(DEFAULTS);
});

test.describe('attract demo storage guard', () => {
  test('writes are dropped while blocked and work again after', () => {
    setItem('example.k', 'a');
    blockWrites(true);
    setItem('example.k', 'b'); setItem('example.new', 'x');
    expect(getItem('example.k')).toBe('a');
    expect(getItem('example.new')).toBeNull();
    blockWrites(false);
    setItem('example.k', 'c');
    expect(getItem('example.k')).toBe('c');
  });
});
