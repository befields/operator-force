import { test } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';

/** Frame-rate probe (PERF=1 only). Real requestAnimationFrame loop for 4 s per stage. */
test.skip(process.env.PERF !== '1', 'set PERF=1');
test('fps per stage and preset at 1920x1080', async ({ page }) => {
  test.setTimeout(1_200_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  const out: Record<string, Record<string, { fps: number; p95ms: number }>> = {};
  for (const quality of ['high', 'low']) {
    await page.goto(pathToFileURL(resolve('dist/operator-force.html')).href);
    await page.evaluate((q) => localStorage.setItem('of.settings.v1', JSON.stringify({ mode: 'full', difficulty: 'normal', quality: q })), quality);
    await page.reload(); await page.waitForTimeout(500);
    out[quality] = {};
    for (const s of ['s1', 's2', 's3', 's4', 's5', 's6']) {
      await page.evaluate((id) => { const o = (window as any).__of; o.start('vertical'); o.jump(id); o.skipCards(); o.godMode(); o.setManual(true); o.sim(20); o.setManual(false); }, s);
      const r = await page.evaluate(() => new Promise<{ fps: number; p95ms: number }>((res) => {
        const d: number[] = []; let last = performance.now(); const t0 = last;
        const f = (t: number) => { d.push(t - last); last = t; if (t - t0 < 4000) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res({ fps: Math.round(1000 * d.length / (t - t0) * 10) / 10, p95ms: Math.round(d[Math.floor(d.length * 0.95)] * 10) / 10 }); } };
        requestAnimationFrame(f);
      }));
      out[quality][s] = r;
    }
  }
  writeFileSync('test-output/fps.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out));
});

test('game-logic cost per 60 Hz tick (no rendering)', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(pathToFileURL(resolve('dist/operator-force.html')).href);
  await page.evaluate(() => localStorage.setItem('of.settings.v1', JSON.stringify({ mode: 'full', difficulty: 'normal' })));
  await page.reload(); await page.waitForTimeout(500);
  const out: Record<string, number> = {};
  for (const s of ['s1', 's2', 's3', 's4', 's5', 's6']) {
    out[s] = await page.evaluate((id) => { const o = (window as any).__of; o.start('vertical'); o.jump(id); o.skipCards(); o.godMode(); o.setManual(true); o.sim(5); const t = performance.now(); o.sim(30); return Math.round((performance.now() - t) / 1800 * 1000) / 1000; }, s);
  }
  writeFileSync('test-output/tick.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out));
});
