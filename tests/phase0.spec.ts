import { test, expect, type Page } from './base';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const SIZES: [number, number][] = [
  [1920, 1080], [1366, 768], [3840, 2160], [1024, 1366], [1366, 1024], [390, 844], [844, 390],
];
const OUT = 'test-output/phase0';
mkdirSync(OUT, { recursive: true });

async function openBuilt(page: Page) {
  const extra: string[] = [];
  page.on('request', (r) => { if (r.url() !== BUILT && !/^(data|blob):/.test(r.url())) extra.push(r.url()); });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BUILT);
  await page.waitForFunction(() => window.__of?.ready === true, null, { timeout: 60_000 });
  return { extra, errors };
}

test('built file makes zero network requests and has CSP', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const { extra, errors } = await openBuilt(page);
  await page.waitForTimeout(1500);
  expect(extra, 'network requests besides the file itself').toEqual([]);
  expect(errors, 'console/page errors').toEqual([]);
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("connect-src 'none'");
  expect(csp).toContain("default-src 'none'");
  expect(csp, 'scripts and styles allowed by hash, not unsafe-inline').not.toContain('unsafe-inline');
  expect(csp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+';/);
});

test('fonts are inlined and loaded', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await openBuilt(page);
  const ok = await page.evaluate(() => [
    document.fonts.check('900 40px "Red Hat Display"'),
    document.fonts.check('700 20px "Red Hat Display"'),
    document.fonts.check('400 20px "Red Hat Mono"'),
  ]);
  expect(ok).toEqual([true, true, true]);
});

for (const [w, h] of SIZES) {
  test(`title screen ${w}x${h}: logo visible, not stretched, nothing clipped`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openBuilt(page);
    await page.evaluate(() => { (window as any).__of.setManual(true); (window as any).__of.step(2.0); });
    const r = await page.evaluate(() => {
      const logo = document.querySelector('img.logo') as HTMLImageElement;
      const b = logo.getBoundingClientRect();
      const inView = (el: Element) => { const q = el.getBoundingClientRect(); return q.left >= 0 && q.top >= 0 && q.right <= innerWidth + 0.5 && q.bottom <= innerHeight + 0.5 && q.width > 0; };
      const clipped = [...document.querySelectorAll('.title *')].filter((e) => e.children.length === 0 && (e.scrollWidth > e.clientWidth + 1 || !inView(e))).map((e) => e.className || e.tagName);
      const smallText = [...document.querySelectorAll('.title *')].filter((e) => e.children.length === 0 && e.textContent && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className);
      return { complete: logo.complete && logo.naturalWidth > 0, natural: logo.naturalWidth / logo.naturalHeight, shown: b.width / b.height, inView: inView(logo), clipped, smallText };
    });
    expect(r.complete).toBe(true);
    expect(r.inView).toBe(true);
    expect(Math.abs(r.shown - r.natural) / r.natural).toBeLessThan(0.01);
    expect(r.clipped).toEqual([]);
    expect(r.smallText).toEqual([]);
    await page.screenshot({ path: `${OUT}/title-${w}x${h}.png` });
  });
}
