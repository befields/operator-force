import { test, expect, type Page } from './base';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';

const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const OUT = 'test-output/phase4';
mkdirSync(OUT, { recursive: true });
const SIZES: [number, number][] = [[1920, 1080], [1366, 768], [3840, 2160], [1024, 1366], [1366, 1024], [390, 844], [844, 390]];

async function boot(page: Page, w: number, h: number, clear = true) {
  await page.setViewportSize({ width: w, height: h });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BUILT);
  if (clear) await page.evaluate(() => localStorage.clear());
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
  return errors;
}
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);
const result = (score: number, pilot = 0) => ({ pilot, score, stage: 4, medals: 3, kits: { wingman: 1, pod: 1 }, gameOver: false });
const noOverflow = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.overlay *')].filter((e) => {
  const he = e as HTMLElement; if (!he.offsetParent || e.children.length || !e.textContent?.trim()) return false;
  const r = e.getBoundingClientRect(); const fs = parseFloat(getComputedStyle(e).fontSize);
  return fs < 12 || r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || (he.scrollWidth > he.clientWidth + 1 && getComputedStyle(he).textOverflow !== 'ellipsis');
}).map((e) => `${e.className}:${e.textContent}`));

test('name entry: typing is sanitized, short names rejected, scores persist after reload', async ({ page }) => {
  const errors = await boot(page, 1600, 900);
  await of(page, 'endRun', [result(42000)]);
  expect((await of(page, 'app')).names).toBe(true);
  await page.keyboard.type('h<a>');
  expect((await of(page, 'app')).name).toBe('HA');
  await page.keyboard.press('Enter');
  expect((await of(page, 'app')).names).toBe(true); // too short: stays open
  await page.keyboard.type('tbot-1!');
  expect((await of(page, 'app')).name).toBe('HATBOT-1');
  await of(page, 'step', 1 / 60);
  await page.screenshot({ path: `${OUT}/name-entry-1600x900.png` });
  await page.keyboard.press('Enter');
  const a = await of(page, 'app');
  expect(a.names).toBe(false); expect(a.tables.booth[0].name).toBe('HATBOT-1'); expect(a.tables.booth[0].score).toBe(42000);
  expect(await page.locator('.scores .sc-row.hl').count()).toBe(1);
  await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/scores-1600x900.png` });
  await page.reload();
  await page.waitForFunction(() => (window as any).__of?.ready === true);
  const b = await of(page, 'app');
  expect(b.tables.booth.length).toBe(1); expect(b.tables.booth[0].name).toBe('HATBOT-1');
  expect(await page.locator('.title .hi').textContent()).toContain('042000');
  expect(errors).toEqual([]);
});

test('name entry with the arcade picker (gamepad-style taps) and 2 players', async ({ page }) => {
  await boot(page, 1366, 768);
  await of(page, 'endRun', [result(900), result(1200, 1)]);
  for (const ch of ['S', 'I', 'L']) await page.locator('.ne-cell', { hasText: new RegExp(`^${ch}$`) }).dispatchEvent('pointerdown');
  await page.locator('.ne-cell', { hasText: 'END' }).dispatchEvent('pointerdown');
  expect((await of(page, 'app')).names).toBe(true); // second pilot
  await page.keyboard.type('HAT'); await page.keyboard.press('Enter');
  const t = (await of(page, 'app')).tables.booth;
  expect(t.map((r: any) => r.name)).toEqual(['HAT', 'SIL']); // sorted by score: HAT 1200, SIL 900
});

test('admin: Ctrl+Shift+A opens, settings persist, reset needs typed confirmation, import rejects tampered file', async ({ page }) => {
  await boot(page, 1600, 900);
  await page.keyboard.press('Control+Shift+KeyA');
  await expect(page.locator('.admin')).toBeVisible();
  await page.locator('.admin select').first().selectOption('full');
  await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/admin-1600x900.png` });
  expect((await of(page, 'app')).settings.mode).toBe('full');
  // reset button stays disabled until RESET is typed
  const reset = page.locator('.admin .btn.danger'); await expect(reset).toBeDisabled();
  await page.locator('.adm-confirm').fill('reset'); await expect(reset).toBeDisabled();
  await page.locator('.adm-confirm').fill('RESET'); await expect(reset).toBeEnabled();
  // tampered import
  const bad = JSON.stringify({ format: 'operator-force-scores', v: 1, scores: [{ v: 1, mode: 'booth', name: 'HACKER', score: 99999999, stage: 6, medals: 0, date: '2026-12-15', kits: {}, check: '00000000' }] });
  await page.locator('.admin input[type=file]').setInputFiles({ name: 'evil.json', mimeType: 'application/json', buffer: Buffer.from(bad) });
  await expect(page.locator('.admin-status.err')).toBeVisible();
  expect((await of(page, 'app')).tables.booth.length).toBe(0);
  // export produces a download
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.admin .btn', { hasText: /export/i }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^operator-force-scores-\d{4}-\d{2}-\d{2}\.json$/);
  await page.keyboard.press('Control+Shift+KeyA');
  await page.reload(); await page.waitForFunction(() => (window as any).__of?.ready === true);
  expect((await of(page, 'app')).settings.mode).toBe('full');
});

test('attract mode starts after idle and any input returns to title', async ({ page }) => {
  await boot(page, 1600, 900);
  await of(page, 'step', 21); // the default idle is 20 s
  expect(await page.evaluate(() => (window as any).__of.mode)).toBe('attract');
  await of(page, 'step', 6);
  await page.screenshot({ path: `${OUT}/attract-stage1-1600x900.jpg`, type: 'jpeg', timeout: 240_000 });
  await of(page, 'step', 25);
  await page.screenshot({ path: `${OUT}/attract-stage4-1600x900.jpg`, type: 'jpeg', timeout: 240_000 });
  await of(page, 'pad', 0, 0, true); await of(page, 'step', 1 / 60);
  expect(await page.evaluate(() => (window as any).__of.mode)).toBe('title');
});

for (const [w, h] of SIZES) {
  test(`name entry + scores fit at ${w}x${h}`, async ({ page }) => {
    await boot(page, w, h);
    await of(page, 'endRun', [result(31337)]);
    expect(await noOverflow(page)).toEqual([]);
    await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/name-${w}x${h}.png` });
    await page.keyboard.type('HATBOT'); await page.keyboard.press('Enter');
    expect(await noOverflow(page)).toEqual([]);
    await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/scores-${w}x${h}.png` });
  });
}

/**
 * Attract (demo) mode: after 20 s idle on the title the autopilot plays about 38 s of real Stage 1 and Stage 4,
 * then the title comes back. ?demo=1 starts it after 2 s and loops it; &label=0 hides the label. Any key, click,
 * tap or pad press ends it and does nothing else. It never writes storage, and reduced motion keeps it from
 * starting by itself. Game time is stepped by hand (window.__of.step), so the 20 s idle takes no real time.
 */
const RH = BUILT;
const OPEN = pathToFileURL(resolve('dist/operator-force-open.html')).href;
const C = JSON.parse(readFileSync('src/content/content.json', 'utf8'));
const SETTINGS = { mode: 'booth', difficulty: 'booth', music: false, sfx: true, volume: 0.5 };

async function demoBoot(page: Page, url = RH, query = '') {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('of.settings.v1', JSON.stringify(s));
    localStorage.setItem('example.other-key', 'kept as is');
  }, SETTINGS);
  await page.goto(url + query);
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
}
const mode = (page: Page) => page.evaluate(() => (window as any).__of.mode as string);
const demoState = (page: Page) => of(page, 'state') as Promise<any>;
const hasRun = (page: Page) => page.evaluate(() => { try { (window as any).__of.state(); return true; } catch { return false; } });
const storage = (page: Page) => page.evaluate(() => {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; out[k] = localStorage.getItem(k)!; }
  return { local: out, session: sessionStorage.length, cookie: document.cookie };
});
const tagVisible = (page: Page) => page.locator('.attract-tag').isVisible();

test('?demo=1 starts real play within a few seconds of real time', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(RH + '?demo=1');
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  // 2 s of game time: a few real seconds on a normal machine; software WebGL on a busy runner can draw ~1 frame a second
  await page.waitForFunction(() => (window as any).__of.mode === 'attract', null, { timeout: 60_000 });
  await expect(page.locator('.attract-tag')).toBeVisible();
  await expect(page.locator('.attract-tag')).toContainText(C.attract.demo);
});

for (const [name, url] of [['Red Hat edition', RH], ['general edition', OPEN]] as const) {
  test(`?demo=1 (${name}): the autopilot plays the real game (moves, scores, advances), then the title, then it loops`, async ({ page }) => {
    await demoBoot(page, url, '?demo=1');
    expect(await mode(page)).toBe('title');
    await of(page, 'step', 2.5);
    expect(await mode(page)).toBe('attract');
    expect(await tagVisible(page)).toBe(true);
    const a = await demoState(page);
    expect(a.stageId).toBe('s1');
    await of(page, 'step', 6);
    const b = await demoState(page);
    expect(b.p1.score).toBeGreaterThan(a.p1.score);
    expect(Math.hypot(b.p1.x - a.p1.x, b.p1.y - a.p1.y)).toBeGreaterThan(0.01);
    expect(b.t).toBeGreaterThan(a.t);
    // after Stage 1 it flies Stage 4 (sideways) and keeps scoring
    await of(page, 'step', 14);
    const c = await demoState(page);
    expect(c.stageId).toBe('s4');
    expect(c.orient).toBe('horizontal');
    await of(page, 'step', 8);
    expect((await demoState(page)).p1.score).toBeGreaterThan(c.p1.score);
    // about 38 s in all, then the title, then the demo again 2 s later
    await of(page, 'step', 11);
    expect(await mode(page)).toBe('title');
    expect(await hasRun(page)).toBe(false);
    expect(await page.locator('.title').isVisible()).toBe(true);
    await of(page, 'step', 2.5);
    expect(await mode(page)).toBe('attract');
  });
}

test('?demo=1&label=0 hides the label but still plays', async ({ page }) => {
  await demoBoot(page, RH, '?demo=1&label=0');
  await of(page, 'step', 2.5);
  expect(await mode(page)).toBe('attract');
  expect(await tagVisible(page)).toBe(false);
  const a = await demoState(page); await of(page, 'step', 4);
  expect((await demoState(page)).p1.score).toBeGreaterThan(a.p1.score);
});

test('the idle demo starts after 20 s on the title, and a key press returns to the title without starting a game', async ({ page }) => {
  await demoBoot(page);
  await of(page, 'step', 19);
  expect(await mode(page)).toBe('title');
  await of(page, 'step', 1.5);
  expect(await mode(page)).toBe('attract');
  expect(await tagVisible(page)).toBe(true);
  // Space is fire, which would start a run on the title: it only ends the demo
  await page.keyboard.down('Space');
  expect(await mode(page)).toBe('title');
  await of(page, 'step', 0.5);
  await page.keyboard.up('Space');
  await of(page, 'step', 0.5);
  expect(await mode(page)).toBe('title');
  expect(await hasRun(page)).toBe(false);
  expect(await tagVisible(page)).toBe(false);
  // the idle timer restarted: the next demo is 20 s away
  await of(page, 'step', 15);
  expect(await mode(page)).toBe('title');
  await of(page, 'step', 6);
  expect(await mode(page)).toBe('attract');
  // Enter / Escape / M (music toggle) end it too, and M changes no setting
  const before = (await of(page, 'app') as any).settings;
  await page.keyboard.press('KeyM');
  expect(await mode(page)).toBe('title');
  expect((await of(page, 'app') as any).settings).toEqual(before);
  // after the demo a normal fire press starts a game as usual
  await page.keyboard.press('Space'); await of(page, 'step', 0.1);
  expect(await mode(page)).toBe('play');
});

test('a click or tap ends the demo without pressing the title button under it; a pad press ends it too', async ({ page }) => {
  await demoBoot(page);
  const btn = page.locator('.title .actl-btn').first();
  const box = (await btn.boundingBox())!;
  const before = (await of(page, 'app') as any).settings;
  await of(page, 'step', 21);
  expect(await mode(page)).toBe('attract');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await mode(page)).toBe('title');
  await of(page, 'step', 0.2);
  expect((await of(page, 'app') as any).settings).toEqual(before);
  expect(await hasRun(page)).toBe(false);
  // a touch on the same spot
  await of(page, 'step', 21);
  expect(await mode(page)).toBe('attract');
  await page.evaluate(([x, y]) => {
    const t = new Touch({ identifier: 1, target: document.elementFromPoint(x, y)!, clientX: x, clientY: y });
    const target = document.elementFromPoint(x, y)!;
    target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], changedTouches: [t] }));
    target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [t] }));
  }, [box.x + box.width / 2, box.y + box.height / 2]);
  expect(await mode(page)).toBe('title');
  expect((await of(page, 'app') as any).settings).toEqual(before);
  // gamepad / touch-stick fire (polled input)
  await of(page, 'step', 21);
  expect(await mode(page)).toBe('attract');
  await of(page, 'pad', 0, 0, true); await of(page, 'step', 1 / 60);
  expect(await mode(page)).toBe('title');
  await of(page, 'step', 0.3); await of(page, 'pad', 0, 0, false); await of(page, 'step', 0.3);
  expect(await mode(page)).toBe('title');
  expect(await hasRun(page)).toBe(false);
});

test('a demo run never writes storage: every key is byte-identical after demos and an exit', async ({ page }) => {
  await demoBoot(page, RH, '?demo=1');
  const before = await storage(page);
  expect(Object.keys(before.local).sort()).toEqual(['example.other-key', 'of.settings.v1']);
  await of(page, 'step', 2.5);
  expect(await mode(page)).toBe('attract');
  await of(page, 'step', 40); // a whole demo and back to the title
  await of(page, 'step', 2.5);
  expect(await mode(page)).toBe('attract');
  await of(page, 'step', 10);
  await page.keyboard.press('KeyN'); // sound effects toggle: swallowed, ends the demo
  expect(await mode(page)).toBe('title');
  expect(await storage(page)).toEqual(before);
});

test('reduced motion: the idle demo does not start by itself; ?demo=1 still works; after an exit ?demo=1 waits the normal idle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demoBoot(page);
  await of(page, 'step', 45);
  expect(await mode(page)).toBe('title');
  await demoBoot(page, RH, '?demo=1');
  await of(page, 'step', 2.5);
  expect(await mode(page)).toBe('attract');
  await page.keyboard.press('Enter');
  expect(await mode(page)).toBe('title');
  await of(page, 'step', 5);
  expect(await mode(page)).toBe('title');
  await of(page, 'step', 16);
  expect(await mode(page)).toBe('attract');
});
