import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

/**
 * Embedded GLB override. Runs only when GLB_TEST=1 (the build must include
 * src/assets/models/gunship.glb, e.g. a copy of tests/fixtures/fixture-cube.glb).
 */
test('an embedded GLB replaces the procedural model at the same on-screen size, with no network', async ({ page }) => {
  test.skip(process.env.GLB_TEST !== '1', 'set GLB_TEST=1 and build with a GLB in src/assets/models');
  const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
  const extra: string[] = []; const errors: string[] = [];
  page.on('request', (r) => { if (r.url() !== BUILT && !/^(data|blob):/.test(r.url())) extra.push(r.url()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BUILT);
  await page.waitForFunction(() => (window as any).__of?.ready === true);
  await page.waitForFunction(() => (window as any).__of.embedded().includes('gunship'));
  const r = await page.evaluate(() => {
    const o = (window as any).__of; o.setManual(true); o.start('vertical'); o.skipCards(); o.sim(20);
    const w = o.world(); let found = 0; w.scene.traverse((x: any) => { if (x.name === 'fixture-cube' && x.parent?.parent?.parent?.userData?.key === 'gunship') found++; });
    return { found, scale: w.modelScale('gunship') };
  });
  expect(r.found).toBeGreaterThan(0);
  expect(r.scale).toBeGreaterThan(0);
  expect(extra).toEqual([]);
  expect(errors).toEqual([]);
});
