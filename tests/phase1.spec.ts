import { test, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const SIZES: [number, number][] = [[1920, 1080], [1366, 768], [3840, 2160], [1024, 1366], [1366, 1024], [390, 844], [844, 390]];
const OUT = 'test-output/phase1';
mkdirSync(OUT, { recursive: true });
const report: Record<string, unknown> = {};

type OF = { setManual(m: boolean): void; step(s: number): void; start(o: string, n?: number): void; measure(): any; skipCards(): void; pad(x: number, y: number, a: boolean): void };
async function boot(page: Page, w: number, h: number) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(BUILT);
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
}

for (const o of ['vertical', 'horizontal'] as const) {
  for (const [w, h] of SIZES) {
    test(`${o} ${w}x${h}: ship scale + layout`, async ({ page }) => {
      await boot(page, w, h);
      const m = await page.evaluate((o) => { const of = (window as any).__of as OF; of.start(o, 2); of.step(0.5); of.skipCards(); of.step(0.25); return of.measure(); }, o);
      report[`${o}-${w}x${h}`] = { frac: o === 'vertical' ? m.shipFracOfRegionW : m.shipFracOfRegionW, region: m.layout.region, hud: m.layout.hud, shipPx: m.ship };
      if (o === 'vertical') { expect(m.shipFracOfRegionW).toBeGreaterThanOrEqual(0.13); expect(m.shipFracOfRegionW).toBeLessThanOrEqual(0.15); }
      else { expect(m.shipFracOfRegionW).toBeGreaterThanOrEqual(0.08); expect(m.shipFracOfRegionW).toBeLessThanOrEqual(0.09); }
      // ship is inside the playfield region on screen
      const R = m.layout.region;
      expect(m.ship.cx).toBeGreaterThan(R.x); expect(m.ship.cx).toBeLessThan(R.x + R.w);
      expect(m.ship.cy).toBeGreaterThan(R.y); expect(m.ship.cy).toBeLessThan(R.y + R.h);
      // HUD text: nothing under 12px, nothing overflowing the viewport
      const bad = await page.evaluate(() => [...document.querySelectorAll('.hud *')].filter((e) => {
        const he = e as HTMLElement; if (!he.offsetParent || e.children.length || !e.textContent?.trim()) return false;
        const r = e.getBoundingClientRect(); const blk = e.closest('.hud-block')?.getBoundingClientRect(); const fs = parseFloat(getComputedStyle(e).fontSize);
        return fs < 12 || r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || he.scrollWidth > he.clientWidth + 1 || (!!blk && (r.right > blk.right + 1 || r.left < blk.left - 1));
      }).map((e) => `${e.className}:${e.textContent}`));
      expect(bad).toEqual([]);
      const logo = await page.evaluate(() => { const i = document.querySelector('.hud-logo') as HTMLImageElement; const r = i.getBoundingClientRect(); return { shown: r.width / r.height, natural: i.naturalWidth / i.naturalHeight, visible: r.width > 0 && r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, titleHidden: (document.querySelector('.title') as HTMLElement).offsetParent === null }; });
      expect(logo.visible).toBe(true); expect(logo.titleHidden).toBe(true);
      expect(Math.abs(logo.shown - logo.natural) / logo.natural).toBeLessThan(0.01);
      await page.screenshot({ path: `${OUT}/${o}-${w}x${h}.png` });
    });
  }
  test(`${o}: movement is clamped to the playfield`, async ({ page }) => {
    await boot(page, 1600, 900);
    const r = await page.evaluate((o) => {
      const of = (window as any).__of as OF; of.start(o, 1);
      of.pad(1, 1, false); of.step(4); const a = of.measure();
      of.pad(-1, -1, false); of.step(6); const b = of.measure();
      return { a, b };
    }, o);
    const R = r.a.layout.region;
    for (const m of [r.a, r.b]) { expect(m.ship.cx).toBeGreaterThan(R.x); expect(m.ship.cx).toBeLessThan(R.x + R.w); expect(m.ship.cy).toBeGreaterThan(R.y); expect(m.ship.cy).toBeLessThan(R.y + R.h); }
    expect(r.a.ship.cx).toBeGreaterThan(r.b.ship.cx);
  });
}
test.afterAll(() => writeFileSync(`${OUT}/scale-report.json`, JSON.stringify(report, null, 2)));
