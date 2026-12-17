import { test, expect, type Page } from './base';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const OUT = 'test-output/phase2';
mkdirSync(OUT, { recursive: true });
async function boot(page: Page, w: number, h: number) {
  await page.setViewportSize({ width: w, height: h });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BUILT);
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
  return errors;
}
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);

test('intro + kit cards', async ({ page }) => {
  const errors = await boot(page, 1600, 900);
  await of(page, 'start', 'vertical', 1); await of(page, 'step', 0.6);
  await page.screenshot({ path: `${OUT}/card-intro-1600x900.png` });
  await of(page, 'step', 7.0); // the intro card now holds 7 s (objectives to read)
  await page.screenshot({ path: `${OUT}/card-kit-1600x900.png` });
  expect(errors).toEqual([]);
});

test('stage 1 approach plays: enemies spawn, player shoots, pickups and tips', async ({ page }) => {
  const errors = await boot(page, 1600, 900);
  await of(page, 'start', 'vertical', 2); await of(page, 'skipCards'); await of(page, 'godMode');
  for (let i = 0; i < 14; i++) { await of(page, 'pad', Math.sin(i * 0.8) * 0.8, i % 3 ? 0.2 : -0.3, true); await of(page, 'step', 1); }
  const s = await of(page, 'state');
  expect(s.enemies + s.p1.score).toBeGreaterThan(0);
  expect(s.p1.score).toBeGreaterThan(500);
  await page.screenshot({ path: `${OUT}/stage1-approach-1600x900.png` });
  expect(errors).toEqual([]);
});

test('stage 1 boss: 3 phases, beam-only armor, clear', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await boot(page, 1600, 900);
  await of(page, 'start', 'vertical', 1); await of(page, 'skipCards'); await of(page, 'godMode'); await of(page, 'giveP', 3);
  await of(page, 'skipToBoss');
  await of(page, 'step', 2);
  await of(page, 'step', 4);
  let s = await of(page, 'state'); expect(s.boss).toBe('ROGUE RELAY');
  await page.screenshot({ path: `${OUT}/stage1-boss-1600x900.png` });
  // fight: hold fire under the boss, release periodically for the beam
  for (let i = 0; i < 90 && s.stage !== 'clear'; i++) {
    await of(page, 'pad', Math.sin(i * 1.3), 0.05, true); await of(page, 'step', 2.0);
    await of(page, 'pad', 0, 0, false); await of(page, 'step', 1.4);
    s = await of(page, 'state');
    if (i === 6) await page.screenshot({ path: `${OUT}/stage1-boss-phase-1600x900.png` });
  }
  expect(s.stage).toBe('clear');
  await of(page, 'step', 1.0);
  await page.screenshot({ path: `${OUT}/stage1-clear-1600x900.png` });
  expect(errors).toEqual([]);
});

for (const [w, h] of [[390, 844], [1366, 768], [1024, 1366]] as const) {
  test(`hud ${w}x${h}`, async ({ page }) => {
    await boot(page, w, h);
    await of(page, 'start', 'vertical', 2); await of(page, 'skipCards'); await of(page, 'godMode'); await of(page, 'giveP', 2);
    await of(page, 'pad', 0.2, 0.3, true); await of(page, 'step', 9);
    const bad = await page.evaluate(() => [...document.querySelectorAll('.hud *')].filter((e) => {
      const he = e as HTMLElement; if (!he.offsetParent || e.children.length || !e.textContent?.trim()) return false;
      const r = e.getBoundingClientRect(); const fs = parseFloat(getComputedStyle(e).fontSize);
      return fs < 12 || r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1;
    }).map((e) => `${e.className}:${e.textContent}`));
    await page.screenshot({ path: `${OUT}/hud-${w}x${h}.png` });
    expect(bad).toEqual([]);
  });
}

test('parity tableau vs reference (1600x900)', async ({ page }) => {
  await boot(page, 1600, 900);
  await of(page, 'start', 'vertical', 2);
  await of(page, 'parityStage1');
  await of(page, 'step', 1 / 60);
  await page.screenshot({ path: `${OUT}/parity-stage1-1600x900.png` });
});
