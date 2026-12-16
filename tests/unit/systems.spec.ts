import { test, expect } from '@playwright/test';
import { AutoQuality } from '../../src/core/autoQuality';
import { buildBindings, KEY_CODE_RE, Input } from '../../src/core/input';
import { sanitizeKeys, sanitizeSettings, DEFAULTS } from '../../src/data/settings';

const feed = (q: AutoQuality, ms: number, seconds: number) => { const out: (string | null)[] = []; for (let t = 0; t < seconds; t += ms / 1000) out.push(q.sample(ms / 1000)); return out.filter(Boolean); };

test.describe('Auto quality', () => {
  test('fast machine stays High and locks after the first window', () => {
    const q = new AutoQuality(); feed(q, 8, 7);
    expect(q.level).toBe('high'); expect(q.locked).toBe(true);
  });
  test('slow machine steps High to Medium to Low, then locks', () => {
    const q = new AutoQuality(); const changes = feed(q, 40, 20);
    expect(changes).toEqual(['medium', 'low']); expect(q.locked).toBe(true);
  });
  test('recovers after one step when Medium is fast enough', () => {
    const q = new AutoQuality(); feed(q, 30, 6); expect(q.level).toBe('medium');
    feed(q, 12, 6); expect(q.level).toBe('medium'); expect(q.locked).toBe(true);
  });
  test('ignores hitches and bad values; reset returns to High', () => {
    const q = new AutoQuality();
    for (const v of [0, -1, NaN, 2, 0.9]) expect(q.sample(v)).toBeNull();
    feed(q, 40, 7); expect(q.level).toBe('medium'); q.reset(); expect(q.level).toBe('high'); expect(q.locked).toBe(false);
  });
});

test.describe('Key remapping', () => {
  test('defaults: WASD/arrows, Space fire, J/K alt for P1; IJKL for P2', () => {
    const b = buildBindings(null);
    expect(b.p1.a).toEqual(['Space']); expect(b.p1.up).toContain('KeyW'); expect(b.p1.aAlt).toEqual(['KeyJ']);
    expect(b.p2.left).toEqual(['KeyJ']); expect(b.p1.c).toEqual(['KeyC']); expect(b.p1.cAlt).toEqual(['KeyL']); expect(b.p2.c).toContain('Slash');
  });
  test('a remapped key becomes primary and is removed from every other action', () => {
    const b = buildBindings({ p1: { a: 'KeyX', b: 'KeyW' }, p2: {} });
    expect(b.p1.a[0]).toBe('KeyX'); expect(b.p1.a).toContain('Space');
    expect(b.p1.b[0]).toBe('KeyW'); expect(b.p1.up).not.toContain('KeyW'); expect(b.p1.up).toContain('ArrowUp');
    const c = buildBindings({ p1: {}, p2: { a: 'Space' } });
    expect(c.p2.a[0]).toBe('Space'); expect(c.p1.a).not.toContain('Space');
  });
  test('one key never does two things across all actions', () => {
    const b = buildBindings({ p1: { up: 'KeyI', a: 'KeyL' }, p2: { b: 'KeyW' } });
    const seen = new Map<string, number>();
    for (const pl of [b.p1, b.p2]) for (const list of Object.values(pl)) for (const c of list) seen.set(c, (seen.get(c) || 0) + 1);
    for (const code of ['KeyI', 'KeyL', 'KeyW']) expect(seen.get(code)).toBe(1);
  });
  test('invalid codes in a map are ignored', () => {
    const b = buildBindings({ p1: { a: '<img>' as string, b: 'javascript' }, p2: {} });
    expect(b.p1.a).toEqual(['Space']); expect(b.p1.b).toEqual(['ShiftLeft']);
  });
  test('sanitizeKeys keeps only known actions, allowed codes, no duplicates', () => {
    const k = sanitizeKeys({ p1: { a: 'KeyX', b: 'KeyX', evil: 'KeyQ', up: 'Meta', down: 'KeyZ'.repeat(10) }, p2: { start: 'KeyP', a: 7 }, p3: { a: 'KeyQ' } });
    expect(k).toEqual({ p1: { a: 'KeyX' }, p2: { start: 'KeyP' } });
    for (const bad of [null, [], 'str', 5]) expect(sanitizeKeys(bad)).toEqual({ p1: {}, p2: {} });
    expect(KEY_CODE_RE.test('KeyA')).toBe(true); expect(KEY_CODE_RE.test('MetaLeft')).toBe(false);
  });
  test('settings: quality defaults to auto; bad quality and keys fall back', () => {
    expect(DEFAULTS.quality).toBe('auto');
    const s = sanitizeSettings({ quality: 'ultra', keys: { p1: { a: 'not a key' } } });
    expect(s.quality).toBe('auto'); expect(s.keys).toEqual({ p1: {}, p2: {} });
    expect(sanitizeSettings({ quality: 'low' }).quality).toBe('low');
  });
});

import { formatButtons, keyName } from '../../src/ui/keyHints';
test.describe('Button prompts', () => {
  test('keyboard shows the key beside A/B; gamepad and touch show A/B only', () => {
    expect(formatButtons('Press {A} to start', true, 'Space', 'ShiftLeft')).toBe('Press A [Space] to start');
    expect(formatButtons('Hold {A} + {B}: failover loop', true, 'KeyX', 'ShiftLeft')).toBe('Hold A [X] + B [L-Shift]: failover loop');
    expect(formatButtons('PLAYBOOK STRIKE | {B}', true, 'Space', 'ShiftLeft')).toBe('PLAYBOOK STRIKE | B [L-SHIFT]');
    expect(formatButtons('Press {A} to start', false, 'Space', 'ShiftLeft')).toBe('Press A to start');
    expect(formatButtons('Hold {C}: charge AI Beam', true, 'Space', 'ShiftLeft', 'KeyC')).toBe('Hold C: charge AI Beam');
    expect(keyName('Numpad0')).toBe('Num 0'); expect(keyName('ArrowUp')).toBe('Up');
  });
});

test.describe('Keyboard taps', () => {
  const key = (type: string, code: string) => Object.assign(new Event(type), { code, repeat: false });
  test('a key that goes down and up between two polls still counts as one press', () => {
    const t = new EventTarget(); const input = new Input(t as unknown as Window);
    input.poll();
    t.dispatchEvent(key('keydown', 'Escape')); t.dispatchEvent(key('keyup', 'Escape'));
    input.poll(); expect(input.pads[0].start).toBe(true);
    input.poll(); expect(input.pads[0].start).toBe(false);
    t.dispatchEvent(key('keydown', 'Space')); t.dispatchEvent(key('keyup', 'Space'));
    input.poll(); expect(input.pads[0].aDown).toBe(true);
    input.poll(); expect(input.pads[0].aDown).toBe(false); expect(input.pads[0].aUp).toBe(true);
  });
  test('a held key stays down across polls; blur releases it', () => {
    const t = new EventTarget(); const input = new Input(t as unknown as Window);
    t.dispatchEvent(key('keydown', 'Space'));
    input.poll(); expect(input.pads[0].aDown).toBe(true);
    input.poll(); expect(input.pads[0].a).toBe(true); expect(input.pads[0].aDown).toBe(false);
    t.dispatchEvent(new Event('blur'));
    input.poll(); expect(input.pads[0].a).toBe(false);
  });
});
