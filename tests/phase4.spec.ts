import { test, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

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
  await of(page, 'step', 31);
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
