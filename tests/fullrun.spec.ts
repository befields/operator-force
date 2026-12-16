import { test, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

/**
 * Full Run flow: s1..s6 in order, each boss beaten through the test hook, a medal card and a
 * Debrief after every stage, camera swings between orientations, then the results card.
 */
const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const OUT = 'test-output/fullrun';
mkdirSync(OUT, { recursive: true });
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);
const mode = (page: Page) => page.evaluate(() => (window as any).__of.mode as string);

test('full run: six stages, debrief after each, swings, medals, results', async ({ page }) => {
  test.setTimeout(1_800_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BUILT);
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('of.settings.v1', JSON.stringify({ mode: 'full', difficulty: 'normal' })); });
  await page.reload();
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await of(page, 'setManual', true);
  await of(page, 'start', 'vertical', 1);
  const seen = new Set<string>(); const order: string[] = []; const log: string[] = []; let debriefs = 0, last = '', medalShot = false;
  for (let i = 0; i < 1500; i++) {
    const m = await mode(page);
    if (m === 'names') { seen.add('names'); break; }
    if (m !== 'play') { seen.add(m); break; }
    const s = await of(page, 'state') as any;
    const tag = `${s.stageId}:${s.phase}:${s.stage}${s.cine !== 'none' ? ':' + s.cine : ''}${s.debrief ? ':debrief' : ''}${s.cards ? ':card' : ''}`;
    if (tag !== last) { log.push(`${i} ${tag}`); last = tag; }
    seen.add(`${s.stageId}:${s.phase}`); if (s.cine !== 'none') seen.add(`cine:${s.cine}`);
    if (!order.includes(s.stageId)) order.push(s.stageId);
    await of(page, 'godMode');
    if (s.debrief) {
      if (s.answer >= 0) {
        if (!seen.has(`debrief:${s.stageId}`)) { seen.add(`debrief:${s.stageId}`); debriefs++; if (debriefs <= 2) await page.screenshot({ path: `${OUT}/debrief-${s.stageId}.jpg`, quality: 80, timeout: 240_000 }); }
        await page.locator('.debrief button').nth(s.answer).click();
      }
      await of(page, 'step', 0.5); continue;
    }
    if (s.phase === 'stage' && s.stage === 'intro') { await of(page, 'skipCards'); await of(page, 'step', 0.2); continue; }
    if (s.phase === 'stage' && s.stage !== 'clear' && !s.cine.startsWith('swing')) {
      if (s.stage !== 'boss') { await of(page, 'skipToBoss'); await of(page, 'sim', 6); await of(page, 'skipCine'); }
      await of(page, 'beatBoss', 120); await of(page, 'skipCine'); await of(page, 'step', 0.2); continue;
    }
    if (s.phase === 'clear' && s.cards && !medalShot) { medalShot = true; await of(page, 'sim', 4.5); await of(page, 'step', 0.1); await page.screenshot({ path: `${OUT}/medals-${s.stageId}.jpg`, quality: 80, timeout: 240_000 }); continue; }
    if (s.phase === 'complete' && !seen.has('shot:complete')) { seen.add('shot:complete'); await of(page, 'step', 0.6); await page.screenshot({ path: `${OUT}/results.jpg`, quality: 85, timeout: 240_000 }); }
    await of(page, 'sim', 0.5); await of(page, 'step', 0.05);
  }
  writeFileSync(`${OUT}/fullrun-log.txt`, log.join('\n') + '\n' + order.join(' ') + '\n' + [...seen].join(' ') + '\n');
  expect(order).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
  for (const id of order) expect(seen, `debrief ${id}`).toContain(`debrief:${id}`);
  for (const k of ['cine:swingOut', 'cine:swingIn', 's6:complete', 'names']) expect(seen, k).toContain(k);
  const stats = await of(page, 'stats').catch(() => null);
  expect(errors).toEqual([]);
  void stats;
});
