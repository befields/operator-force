import { test, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const OUT = 'test-output/phase3';
mkdirSync(OUT, { recursive: true });

async function boot(page: Page, w: number, h: number) {
  await page.setViewportSize({ width: w, height: h });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BUILT);
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
  return errors;
}
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);
const mode = (page: Page) => page.evaluate(() => (window as any).__of.mode as string);

test('pod kit: summon, levels, attach side, launch and recall, bits, missile, speed, death', async ({ page }) => {
  const errors = await boot(page, 1600, 900);
  await of(page, 'start', 'horizontal', 1); await of(page, 'skipCards'); await of(page, 'skipCine'); await of(page, 'godMode');
  let pod = await of(page, 'pod'); expect(pod.state).toBe('none');
  await of(page, 'give', 'crystal', 2, 1); // gold summons the pod
  pod = await of(page, 'pod'); expect(pod.level).toBe(1); expect(pod.crystal).toBe('gold'); expect(pod.state).toBe('arrive');
  await of(page, 'pad', 0, 0, false); await of(page, 'step', 3);
  pod = await of(page, 'pod'); expect(pod.state).toBe('attached'); expect(pod.side).toBe(-1); // arrives from behind: back side
  await of(page, 'give', 'crystal', 0, 3);
  pod = await of(page, 'pod'); expect(pod.level).toBe(3); expect(pod.crystal).toBe('red');
  // B launches, B again recalls
  await of(page, 'pad', 0, 0, false, true); await of(page, 'step', 1 / 60); await of(page, 'pad', 0, 0, false, false); await of(page, 'step', 0.6);
  pod = await of(page, 'pod'); expect(['launched', 'free']).toContain(pod.state);
  await of(page, 'pad', 0, 0, false, true); await of(page, 'step', 1 / 60); await of(page, 'pad', 0, 0, false, false);
  pod = await of(page, 'pod'); expect(pod.state).toBe('recall');
  await of(page, 'step', 3); pod = await of(page, 'pod'); expect(pod.state).toBe('attached');
  for (let i = 0; i < 3; i++) await of(page, 'give', 'bit');
  await of(page, 'give', 'missile'); for (let i = 0; i < 6; i++) await of(page, 'give', 'speed');
  pod = await of(page, 'pod'); expect(pod.bits).toBe(2); expect(pod.missile).toBe(true); expect(pod.speed).toBe(4);
  // firing produces shots; holding charges the beam and releasing fires it
  await of(page, 'pad', 0, 0, true); await of(page, 'step', 2.2);
  const charged = await of(page, 'pod'); expect(charged.charge).toBeGreaterThan(0.9);
  await of(page, 'pad', 0, 0, false); await of(page, 'step', 1 / 60);
  const after = await of(page, 'pod'); expect(after.charge).toBe(0);
  // death: pod drops to Lv1, bits are lost
  await of(page, 'kill'); await of(page, 'step', 0.1);
  const dead = await of(page, 'pod'); expect(dead.level).toBe(1); expect(dead.bits).toBe(0); expect(dead.missile).toBe(true);
  expect(errors).toEqual([]);
});

for (const [w, h] of [[1920, 1080], [1366, 768], [844, 390], [1024, 1366]] as const) {
  test(`horizontal hud ${w}x${h}`, async ({ page }) => {
    const errors = await boot(page, w, h);
    await of(page, 'start', 'horizontal', 2); await of(page, 'skipCards'); await of(page, 'skipCine'); await of(page, 'godMode');
    await of(page, 'give', 'crystal', 1, 2); await of(page, 'give', 'bit', 0, 1); await of(page, 'give', 'missile');
    await of(page, 'pad', 0.2, 0.3, true); await of(page, 'step', 6);
    const bad = await page.evaluate(() => [...document.querySelectorAll('.hud *')].filter((e) => {
      const he = e as HTMLElement; if (!he.offsetParent || e.children.length || !e.textContent?.trim()) return false;
      const r = e.getBoundingClientRect(); const fs = parseFloat(getComputedStyle(e).fontSize);
      return fs < 12 || r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || he.scrollWidth > he.clientWidth + 1;
    }).map((e) => `${e.className}:${e.textContent}`));
    await page.screenshot({ path: `${OUT}/hud-h-${w}x${h}.jpg`, type: 'jpeg', quality: 85, timeout: 240_000 });
    expect(bad).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('parity tableau stage 4 (1600x900)', async ({ page }) => {
  await boot(page, 1600, 900);
  await of(page, 'start', 'vertical', 2);
  await of(page, 'parityStage4');
  await of(page, 'step', 1 / 60);
  await page.screenshot({ path: `${OUT}/parity-stage4-1600x900.png`, timeout: 240_000 });
});

/**
 * Booth Run, end to end, played through the real game loop with god mode:
 * Stage 1 approach and boss, clear card, Debrief (answered by clicking the right
 * button), camera swing, Stage 4 approach and The Tangle, run complete card, back to title.
 */
test('booth run end to end with debrief', async ({ page }) => {
  test.setTimeout(1_500_000);
  const errors = await boot(page, 1600, 900);
  await of(page, 'start', 'vertical', 1);
  const seen = new Set<string>(); const log: string[] = [];
  let debriefAnswered = false, last = '';
  for (let i = 0; i < 900; i++) {
    const m = await mode(page);
    if (m === 'names') { seen.add('names'); await page.keyboard.type('BOOTH BOT'); await page.keyboard.press('Enter'); continue; }
    if (m === 'scores') { seen.add('scores'); await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/run-scores.jpg`, type: 'jpeg', quality: 85 }); await of(page, 'pad', 0, 0, true); await of(page, 'step', 1); await of(page, 'pad', 0, 0, false); await of(page, 'step', 0.2); continue; }
    if (m !== 'play') { seen.add(m); break; }
    const s = await of(page, 'state');
    const tag = `${s.stageId}:${s.phase}:${s.stage}${s.cine !== 'none' ? ':' + s.cine : ''}${s.debrief ? ':debrief' : ''}`;
    if (tag !== last) { log.push(`${i} ${tag} score=${s.p1.score}`); console.log(log[log.length - 1]); last = tag; }
    seen.add(`${s.stageId}:${s.phase}`); if (s.cine !== 'none') seen.add(`cine:${s.cine}`);
    await of(page, 'godMode');
    if (s.debrief) {
      if (s.answer >= 0 && !debriefAnswered) {
        if (!seen.has('shot:debrief')) { seen.add('shot:debrief'); await page.screenshot({ path: `${OUT}/run-debrief.jpg`, type: 'jpeg', quality: 85, timeout: 240_000 }); }
        await page.locator('.debrief button').nth(s.answer).click();
        debriefAnswered = true;
      }
      await of(page, 'pad', 0, 0, false); await of(page, 'step', 0.5); continue;
    }
    if (s.phase === 'stage' && s.stage === 'intro') { await of(page, 'pad', 0, 0, true); await of(page, 'step', 0.1); await of(page, 'pad', 0, 0, false); await of(page, 'step', 0.4); continue; }
    if (s.phase === 'stage' && (s.stage === 'run' || s.stage === 'boss' || s.stage === 'warning')) {
      // line up with the weak point, hold to charge, release to fire the beam
      // align in small steps (closed loop, in the page), then hold still to charge and release
      await page.evaluate(() => {
        const of = (window as any).__of;
        for (let k = 0; k < 12; k++) {
          const s = of.state(); const v = s.orient === 'vertical'; const aim = s.target ?? s.weak;
          const err = aim ? (v ? aim.x - s.p1.x : aim.y - s.p1.y) : 0;
          const d = Math.max(-1, Math.min(1, err * 1.5)); of.pad(v ? d : 0, v ? 0 : d, true); of.sim(1 / 15);
        }
      });
      await of(page, 'pad', 0, 0, true); await of(page, 'sim', 1.3);
      await of(page, 'pad', 0, 0, false); await of(page, 'step', 0.5);
      if (s.stage === 'boss' && !seen.has(`shot:boss:${s.stageId}`)) { seen.add(`shot:boss:${s.stageId}`); await page.screenshot({ path: `${OUT}/run-boss-${s.stageId}.jpg`, type: 'jpeg', quality: 85, timeout: 240_000 }); }
      continue;
    }
    if (s.phase === 'complete' && !seen.has('shot:complete')) { seen.add('shot:complete'); await of(page, 'step', 0.6); await page.screenshot({ path: `${OUT}/run-complete.jpg`, type: 'jpeg', quality: 85, timeout: 240_000 }); }
    await of(page, 'pad', 0, 0, false); await of(page, 'step', 0.5);
  }
  // the score survives a reload
  await page.reload(); await page.waitForFunction(() => (window as any).__of?.ready === true);
  const saved = await page.evaluate(() => (window as any).__of.app().tables.booth);
  expect(saved[0]?.name).toBe('BOOTH BOT'); seen.add(`saved:${saved[0]?.score}`);
  writeFileSync(`${OUT}/booth-run-log.txt`, log.join('\n') + '\n' + [...seen].join(' ') + '\n');
  expect(debriefAnswered).toBe(true);
  for (const k of ['s1:stage', 's1:debrief', 's1:swing', 's4:stage', 's4:complete', 'cine:bossIntro', 'cine:bossKill', 'cine:swingOut', 'names', 'scores', 'title']) expect(seen, k).toContain(k);
  expect(errors).toEqual([]);
});
