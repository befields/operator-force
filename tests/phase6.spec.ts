import { test, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const OUT = 'test-output/phase6';
mkdirSync(OUT, { recursive: true });
const STAGES = (process.env.STAGES ?? 's1,s2,s3,s4,s5,s6').split(',');

async function boot(page: Page, w = 1600, h = 900) {
  await page.setViewportSize({ width: w, height: h });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BUILT);
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('of.settings.v1', JSON.stringify({ mode: 'full', difficulty: 'normal' })); });
  await page.reload();
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
  return errors;
}
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);
/** Simulate s seconds (no draw), holding fire, then draw one frame. */
async function play(page: Page, seconds: number) {
  await page.evaluate((s) => { const o = (window as any).__of; for (let t = 0; t < s; t += 1 / 30) { o.pad(0, 0, true); o.sim(1 / 30); } o.pad(0, 0, false); }, seconds);
  await of(page, 'step', 1 / 60);
}

for (const id of STAGES) {
  test(`stage ${id}: gameplay, mid-boss and boss render without errors`, async ({ page }) => {
    test.setTimeout(900_000);
    const errors = await boot(page);
    await of(page, 'start', 'vertical');
    await of(page, 'jump', id);
    await of(page, 'skipCards'); await of(page, 'godMode');
    await play(page, 14);
    const st = await of(page, 'state') as { stageId: string; enemies: number };
    expect(st.stageId).toBe(id);
    await page.screenshot({ path: `${OUT}/${id}-gameplay.jpg`, quality: 85, timeout: 240_000 });
    await of(page, 'skipToMid'); await play(page, 6); await of(page, 'skipCine');
    const mid = await of(page, 'state') as { boss: string | null };
    await page.screenshot({ path: `${OUT}/${id}-midboss.jpg`, quality: 85, timeout: 240_000 });
    await of(page, 'skipToBoss'); await play(page, 5.5); await of(page, 'skipCine'); await play(page, 1);
    const boss = await of(page, 'state') as { boss: string | null };
    await page.screenshot({ path: `${OUT}/${id}-boss.jpg`, quality: 85, timeout: 240_000 });
    expect(boss.boss).not.toBeNull();
    if (id === 's6') {
      await of(page, 'bossPhase', 3); await play(page, 3);
      await page.screenshot({ path: `${OUT}/${id}-boss-3d.jpg`, quality: 85, timeout: 240_000 });
      expect((await of(page, 'state') as { boss: string | null }).boss).not.toBeNull();
    }
    if (id !== 's1') expect(mid.boss).not.toBeNull();
    expect(errors).toEqual([]);
  });
}
