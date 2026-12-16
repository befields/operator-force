import { test, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

/**
 * Phase 7: every kit's HUD at all 7 required sizes (no overlap, no clipping, text >= 12 px),
 * bullet readability per stage (sampled pixels), accessibility settings, remapped keys and
 * the Auto quality preset.
 */
const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const OUT = 'test-output/phase7';
mkdirSync(OUT, { recursive: true });
const SIZES: [number, number][] = [[1920, 1080], [1366, 768], [3840, 2160], [1024, 1366], [1366, 1024], [390, 844], [844, 390]];
const STAGES = ['s1', 's2', 's3', 's4', 's5', 's6'];

async function boot(page: Page, w = 1600, h = 900, settings: object = { mode: 'full', difficulty: 'normal' }) {
  await page.setViewportSize({ width: w, height: h });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BUILT);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('of.settings.v1', JSON.stringify(s)); }, settings);
  await page.reload();
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
  return errors;
}
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);

/** Text problems inside the HUD plus overlapping HUD blocks. */
async function hudProblems(page: Page) {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const e of document.querySelectorAll('.hud *')) {
      const he = e as HTMLElement; if (!he.offsetParent || e.children.length || !e.textContent?.trim()) continue;
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); const fs = parseFloat(cs.fontSize);
      if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
      if (fs < 12) bad.push(`small:${he.className}:${e.textContent}`);
      if (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -1) bad.push(`offscreen:${he.className}:${e.textContent}`);
      if (he.scrollWidth > he.clientWidth + 1 && cs.textOverflow !== 'ellipsis') bad.push(`clipped:${he.className}:${e.textContent}`);
    }
    // top-level HUD blocks must not overlap each other
    const blocks = [...document.querySelectorAll('.hud-area > *')].filter((e) => (e as HTMLElement).offsetParent && !(e as HTMLElement).hidden)
      .map((e) => ({ n: (e as HTMLElement).className.split(' ')[0], r: e.getBoundingClientRect() })).filter((b) => b.r.width > 2 && b.r.height > 2);
    for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i].r, b = blocks[j].r;
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 2 && oy > 2) bad.push(`overlap:${blocks[i].n}/${blocks[j].n}`);
    }
    return bad;
  });
}

for (const [w, h] of SIZES) {
  test(`every kit HUD fits at ${w}x${h}`, async ({ page }) => {
    test.setTimeout(600_000);
    const errors = await boot(page, w, h);
    await of(page, 'start', 'vertical');
    const all: string[] = [];
    for (const id of STAGES) {
      await of(page, 'jump', id); await of(page, 'skipCards'); await of(page, 'godMode');
      await of(page, 'pad', 0, 0, true); await of(page, 'sim', 1.5); await of(page, 'pad', 0, 0, false);
      for (const b of await hudProblems(page)) all.push(`${id} ${b}`);
      if (w <= 1920 && (id === 's2' || id === 's3' || id === 's6')) { await of(page, 'step', 1 / 60); await page.screenshot({ path: `${OUT}/hud-${id}-${w}x${h}.jpg`, quality: 75, timeout: 240_000 }); }
    }
    expect(all).toEqual([]);
    expect(errors).toEqual([]);
  });
}


test('bullet readability: sampled bolt pixels contrast with their surroundings on every stage', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await boot(page, 1600, 900);
  await of(page, 'start', 'vertical');
  const report: string[] = []; const fails: string[] = [];
  for (const id of STAGES) {
    await of(page, 'jump', id); await of(page, 'skipCards'); await of(page, 'godMode');
    await of(page, 'pad', 0, 0, false); await of(page, 'sim', 8);
    const bolts = await of(page, 'contrastProbe') as { x: number; y: number; r: number; color: string }[];
    const png = (await page.screenshot({ type: 'png', timeout: 240_000 })).toString('base64');
    await page.screenshot({ path: `${OUT}/contrast-${id}.jpg`, quality: 80, timeout: 240_000 });
    const res = await page.evaluate(async ([png, bolts]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      // WCAG relative luminance of an sRGB pixel
      const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const lum = (r: number, gg: number, b: number) => 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b);
      const at = (x: number, y: number) => { const i = (Math.round(y) * c.width + Math.round(x)) * 4; return lum(d[i], d[i + 1], d[i + 2]); };
      const ring = (b: { x: number; y: number }, rad: number) => { const v: number[] = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; v.push(at(b.x + Math.cos(a) * rad, b.y + Math.sin(a) * rad)); } return v.sort((p, q) => p - q); };
      const cr = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return (bolts as { x: number; y: number; r: number; color: string }[]).filter((b) => b.x > 4 && b.y > 4 && b.x < c.width - 4 && b.y < c.height - 4).map((b) => {
        const core = Math.max(at(b.x, b.y), at(b.x + 1, b.y), at(b.x, b.y + 1));
        const rg = [...ring(b, b.r * 0.37), ...ring(b, b.r * 0.42)].sort((p, q) => p - q); const ringL = rg[Math.floor(rg.length / 4)]; // darker quarter of the ring band
        const bg = ring(b, b.r * 1.7); const bgL = bg[Math.floor(bg.length / 2)];
        return { x: Math.round(b.x), y: Math.round(b.y), r: +b.r.toFixed(1), color: b.color, coreBg: +cr(core, bgL).toFixed(2), ringBg: +cr(ringL, bgL).toFixed(2), coreRing: +cr(core, ringL).toFixed(2) };
      });
    }, [png, bolts] as const);
    for (const r of res) {
      report.push(`${id} ${JSON.stringify(r)}`);
      // WCAG 1.4.11 non-text contrast (3:1): the white core must stand out from its own dark ring,
      // and the bolt (core or ring) must stand out from the scene behind it
      if (r.coreRing < 3 || Math.max(r.coreBg, r.ringBg) < 3) fails.push(`${id} ${JSON.stringify(r)}`);
    }
    expect(res.length, `${id} probes`).toBeGreaterThan(8);
  }
  writeFileSync(`${OUT}/contrast-report.txt`, report.join('\n') + '\n');
  expect(fails).toEqual([]);
  expect(errors).toEqual([]);
});

test('accessibility: reduce-flash stops blinking, colorblind mode swaps green, remapped keys work', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await boot(page, 1600, 900, { mode: 'full', reduceFlash: true, colorblind: true });
  const attrs = await page.evaluate(() => ({ rf: document.documentElement.dataset.reduceFlash, cb: document.documentElement.dataset.colorblind }));
  expect(attrs).toEqual({ rf: '1', cb: '1' });
  await of(page, 'start', 'vertical'); await of(page, 'jump', 's3'); await of(page, 'skipCards');
  await of(page, 'sim', 1);
  const anim = await page.evaluate(() => {
    const w = document.createElement('div'); w.className = 'hud-warning'; document.querySelector('.hud')!.appendChild(w);
    const a = getComputedStyle(w).animationName; w.remove();
    const seg = document.querySelector('.uptime-segs i.on'); return { warn: a, seg: seg ? getComputedStyle(seg).backgroundImage : '' };
  });
  expect(anim.warn).toBe('none');
  expect(anim.seg).toContain('42, 138, 255'); // blue, not green
  // remap P1 fire to X in the admin menu, then hold X in play
  await of(page, 'toTitle');
  await page.keyboard.press('Control+Shift+KeyA');
  await page.locator('[data-key="p1.a"]').click();
  await page.keyboard.press('KeyX');
  await expect(page.locator('[data-key="p1.a"]')).toHaveText('X');
  await page.keyboard.press('Control+Shift+KeyA');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('of.settings.v1') ?? '{}').keys);
  expect(saved.p1.a).toBe('KeyX');
  await of(page, 'start', 'vertical'); await of(page, 'skipCards');
  await page.keyboard.down('KeyX'); await of(page, 'step', 0.1);
  const held = await of(page, 'pads') as { a: boolean }[];
  await page.keyboard.up('KeyX');
  await page.keyboard.down('Space'); await of(page, 'step', 0.1);
  const space = await of(page, 'pads') as { a: boolean }[];
  await page.keyboard.up('Space');
  expect(held[0].a).toBe(true);
  expect(space[0].a).toBe(true); // defaults stay as extra keys unless another action takes them
  // separate charge button: holding fire never charges; holding C charges, releasing fires the beam
  await of(page, 'giveP', 1);
  await page.keyboard.down('Space'); await of(page, 'step', 2.5);
  const autofire = await page.evaluate(() => (window as any).__of.world().beams[0].active as boolean);
  await page.keyboard.up('Space');
  expect(autofire).toBe(false);
  await page.keyboard.down('KeyC'); await of(page, 'step', 2.5); await page.keyboard.up('KeyC'); await of(page, 'step', 0.05);
  const beam = await page.evaluate(() => (window as any).__of.world().beams[0].active as boolean);
  expect(beam).toBe(true);
  expect(errors).toEqual([]);
});

test('auto quality preset is the default and reports its level', async ({ page }) => {
  const errors = await boot(page, 1600, 900, {});
  const q = await page.evaluate(() => (window as any).__of.app().quality);
  expect(q.setting).toBe('auto');
  expect(['high', 'medium', 'low']).toContain(q.level);
  expect(q.pixelRatio).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});
