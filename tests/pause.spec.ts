import { test, expect } from './base';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
test('pause: Esc/P toggle, auto-pause on focus loss, click to resume', async ({ page }) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(pathToFileURL(resolve('dist/operator-force.html')).href);
  // wait for the game itself rather than a fixed time: on a slower machine the title is not up after 1.5 s
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  // On a slow software-rendered runner a frame can take longer than any fixed wait, so each step
  // waits (up to 15 s) for the pause state to change, then checks it exactly as before.
  const paused = () => st().then((s) => s.paused);
  const st = () => page.evaluate(() => { const o = (window as any).__of; const s = o.state(); return { x: s.p1?.x, t: s.t, paused: !(document.querySelector('.hud-paused') as HTMLElement).hidden, why: !(document.querySelector('.hud-paused-why') as HTMLElement).hidden }; });
  // Start a run the way the other specs do. Pressing Space through the menus on a timer failed on
  // slow runners, when a press landed while a menu was still coming up; the menus have their own tests.
  await page.evaluate(() => { const o = (window as any).__of; o.start('vertical'); o.skipCards(); });
  // a run is under way before focus is lost
  await expect.poll(() => page.evaluate(() => { try { return (window as any).__of.state().stage !== 'intro'; } catch { return false; } }), { timeout: 30_000 }).toBe(true);
  // ...and actually running: keys are read only inside the game loop, and on a software-rendered runner the first
  // frames of a run (compiling the scene) can take many seconds, so wait for game time to move before any key press.
  await expect.poll(() => st().then((s) => s.t), { timeout: 90_000 }).toBeGreaterThan(0.3);
  // simulate losing focus (as when the embedding page takes it)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect.poll(paused, { timeout: 15_000 }).toBe(true);
  const a = await st(); console.log('blurred', JSON.stringify(a)); expect(a.paused).toBe(true); expect(a.why).toBe(true);
  await page.screenshot({ path: 'test-output/paused.jpg', type: 'jpeg', quality: 70 });
  await page.locator('.hud-paused').click();
  await expect.poll(paused, { timeout: 15_000 }).toBe(false);
  const b = await st(); console.log('clicked', JSON.stringify(b)); expect(b.paused).toBe(false);
  await page.keyboard.press('Escape'); await expect.poll(paused, { timeout: 15_000 }).toBe(true);
  const c = await st(); expect(c.paused).toBe(true); expect(c.why).toBe(false);
  await page.keyboard.press('KeyP'); await expect.poll(paused, { timeout: 15_000 }).toBe(false);
  const d = await st(); expect(d.paused).toBe(false);
  // hold the key until the ship moves (up to 15 s): on a slow runner a fixed second can pass without a game update
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => st().then((s) => s.x), { timeout: 15_000 }).not.toBe(d.x);
  await page.keyboard.up('ArrowRight');
  const e = await st(); console.log('moved', JSON.stringify(d), JSON.stringify(e)); expect(e.x).not.toBe(d.x);
});
