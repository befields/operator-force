import { test, expect, type Page } from './base';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

/**
 * The Arcade learning standard, played in the browser with coaching on (as a player gets it):
 * what you'll learn on the title and stage cards, tool calls where only the right product wins,
 * why cards that hold, misses that come back, tips that pause play, and an end report that teaches
 * after a win, a loss or a quit. Both editions.
 */
const RH = pathToFileURL(resolve('dist/operator-force.html')).href;
const OPEN = pathToFileURL(resolve('dist/operator-force-open.html')).href;
const OUT = 'test-output/learning';
mkdirSync(OUT, { recursive: true });
const C = JSON.parse(readFileSync('src/content/content.json', 'utf8'));

async function boot(page: Page, url = RH, settings: Record<string, unknown> = { mode: 'booth', difficulty: 'booth' }) {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(url);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('of.settings.v1', JSON.stringify(s)); }, settings);
  await page.reload();
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
}
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);
const learn = (page: Page) => of(page, 'learn') as Promise<any>;
const fire = async (page: Page) => { await of(page, 'pad', 0, 0, true, false, false); await of(page, 'step', 0.05); await of(page, 'pad', 0, 0, false, false, false); await of(page, 'step', 0.05); };
/** Play (god mode) until a tool call is up, or give up after maxS of game time. */
async function untilToolCall(page: Page, maxS = 40) {
  for (let t = 0; t < maxS; t += 0.5) { const L = await learn(page); if (L.tool) return L; if (L.tipHeld) { await of(page, 'step', 1.6); await fire(page); continue; } await of(page, 'godMode'); await of(page, 'sim', 0.5); }
  return learn(page);
}
const name = (k: string) => C.products[k].name as string;

test('title and stage cards say what you will learn; fire cannot skip a card in its first 1.5 s', async ({ page }) => {
  await boot(page);
  const title = await page.locator('.title-learn').innerText();
  expect(title).toContain(C.title.learnTitle);
  for (const l of C.title.learn) expect(title).toContain(l);
  expect(title).toContain(C.title.how);
  await of(page, 'start', 'vertical', 1, true, 7);
  await of(page, 'step', 0.3);
  let L = await learn(page);
  expect(L.card).toBe('intro');
  for (const o of C.stages.s1.objectives) expect(L.cardText).toContain(o);
  expect(L.cardText, 'the intro card does not name the tool').not.toContain('Edge Manager');
  await fire(page); await of(page, 'step', 0.2);
  L = await learn(page); expect(L.card, 'still the intro card after fire at 0.5 s').toBe('intro');
  await of(page, 'step', 1.2); await fire(page);
  L = await learn(page); expect(L.card).toBe('kit');
});

test('tool call: neutral options, a wrong pick holds its why with play paused, and the threat comes back', async ({ page }) => {
  test.setTimeout(600_000);
  await boot(page);
  await of(page, 'start', 'vertical', 1, true, 11); await of(page, 'skipCards');
  let L = await untilToolCall(page);
  expect(L.tool, 'a tool call arrives in Stage 1').toBeTruthy();
  expect(L.tool.options.length).toBe(3);
  const looks = await page.evaluate(() => [...document.querySelectorAll('.toolcall-choice')].map((b) => ({ img: b.querySelectorAll('img').length, bg: getComputedStyle(b).backgroundColor, sel: b.classList.contains('sel') })));
  expect(looks.every((x) => x.img === 0)).toBe(true);
  expect(new Set(looks.filter((x) => !x.sel).map((x) => x.bg)).size, 'unselected options look the same').toBe(1);
  expect(await page.locator('.toolcall-threat').innerText(), 'the threat never names its tool').not.toContain(name(L.tool.right));
  await page.screenshot({ path: `${OUT}/toolcall.jpg`, quality: 80, timeout: 240_000 });
  const firstId = L.tool.id, wrong = L.tool.options.find((k: string) => k !== L.tool.right);
  // choices are locked for a moment so a held fire can't pick one unread
  await page.locator(`.toolcall-choice[data-key="${wrong}"]`).dispatchEvent('pointerdown'); await of(page, 'step', 0.1);
  expect((await learn(page)).tool.phase).toBe('choose');
  await of(page, 'step', 1.3);
  await page.locator(`.toolcall-choice[data-key="${wrong}"]`).dispatchEvent('pointerdown'); await of(page, 'step', 0.1);
  const t0 = (await of(page, 'state') as any).t;
  for (let i = 0; i < 6; i++) await of(page, 'step', 1);
  L = await learn(page);
  expect(L.tool?.phase, 'the why card is still up after 6 s').toBe('result');
  expect(L.tool.text).toContain(C.toolCall.wrong);
  expect(L.tool.text).toContain(`Right tool: ${name(L.tool.right)}`);
  expect(L.tool.text).toContain(C.toolCall.back);
  expect((await of(page, 'state') as any).t, 'play is paused while it shows').toBe(t0);
  await page.screenshot({ path: `${OUT}/toolcall-wrong.jpg`, quality: 80, timeout: 240_000 });
  await fire(page);
  expect((await learn(page)).tool).toBeNull();
  L = await untilToolCall(page);
  expect(L.tool.id, 'the missed threat is the next tool call').toBe(firstId);
  expect(L.tool.text).toContain(C.toolCall.comeback);
  await of(page, 'step', 1.3);
  await page.locator(`.toolcall-choice[data-key="${L.tool.right}"]`).dispatchEvent('pointerdown'); await of(page, 'step', 0.1);
  L = await learn(page);
  expect(L.tool.text).toContain(C.toolCall.right);
  expect(L.coach.tools.find((t: any) => t.id === firstId)).toMatchObject({ first: false, solved: true });
});

test('a tip pauses play the first time it shows, and fire only moves on after 1.5 s', async ({ page }) => {
  await boot(page);
  await of(page, 'start', 'vertical', 1, true, 3); await of(page, 'skipCards'); await of(page, 'godMode');
  await page.evaluate(() => (window as any).__of.world().emit({ type: 'pickup', kind: 'B', result: '' }));
  await of(page, 'step', 0.1); await of(page, 'step', 0.1);
  expect((await learn(page)).tipHeld).toBe(true);
  const t0 = (await of(page, 'state') as any).t;
  await of(page, 'step', 0.5); await fire(page);
  expect((await learn(page)).tipHeld, 'fire at under 1.5 s does not dismiss it').toBe(true);
  expect((await of(page, 'state') as any).t).toBe(t0);
  await of(page, 'step', 1.2); await fire(page);
  expect((await learn(page)).tipHeld).toBe(false);
});

test('lose on purpose: the miss comes back at the Last call, and the end report teaches', async ({ page }) => {
  test.setTimeout(600_000);
  await boot(page);
  await of(page, 'start', 'vertical', 1, true, 21); await of(page, 'skipCards');
  let L = await untilToolCall(page);
  const missed = L.tool.id, wrong = L.tool.options.find((k: string) => k !== L.tool.right), right = L.tool.right;
  await of(page, 'step', 1.3);
  await page.locator(`.toolcall-choice[data-key="${wrong}"]`).dispatchEvent('pointerdown'); await of(page, 'step', 1.7); await fire(page);
  // crash until the run is over, before the next tool call comes round
  for (let i = 0; i < 12 && (await learn(page)).phase === 'stage'; i++) { await of(page, 'kill'); await of(page, 'sim', 1.2); }
  L = await learn(page);
  expect(L.endKind).toBe('over');
  expect(L.tool?.id, 'the miss comes back before the report').toBe(missed);
  expect(L.tool.text).toContain(C.toolCall.lastCall);
  await of(page, 'step', 1.3);
  await page.locator(`.toolcall-choice[data-key="${wrong}"]`).dispatchEvent('pointerdown'); await of(page, 'step', 1.7);
  expect((await learn(page)).tool.text).toContain(C.toolCall.noBack);
  await fire(page);
  const pages: Record<string, string> = {};
  for (let i = 0; i < 6; i++) {
    if (await page.evaluate(() => (window as any).__of.mode) !== 'play') break;
    L = await learn(page); if (L.card !== 'report') break;
    pages[L.cardPage] = L.cardText; await page.screenshot({ path: `${OUT}/report-loss-${L.cardPage}.jpg`, quality: 80, timeout: 240_000 });
    await of(page, 'step', 1.6); await fire(page);
  }
  expect(pages.summary).toContain(C.report.gameOver);
  expect(pages.summary).toContain(C.report.canNow);
  for (const l of C.report.canNowLines) expect(pages.summary).toContain(l);
  expect(pages.missed).toContain(C.report.missed);
  expect(pages.missed).toContain(`Right tool: ${name(right)}.`);
  expect(pages.products).toContain(name(right));
  expect(pages.products).toContain(C.products[right].docs);
  expect(pages.products).toContain(C.report.nextTitle);
  expect(pages.products).toContain('Pod Hopper');
});

test('pause shows how to play, and ending the run there still shows the teaching report', async ({ page }) => {
  await boot(page);
  await of(page, 'start', 'vertical', 1, true, 5); await of(page, 'skipCards'); await of(page, 'step', 0.2);
  await of(page, 'pause', true);
  const how = await page.locator('.hud-paused-how').innerText();
  expect(how).toContain(C.hud.howTitle); expect(how).toContain(C.hud.goal);
  await page.screenshot({ path: `${OUT}/paused-howto.jpg`, quality: 80, timeout: 240_000 });
  await page.keyboard.press('KeyQ'); await of(page, 'step', 0.1);
  const L = await learn(page);
  expect(L.endKind).toBe('quit');
  expect(L.card).toBe('report');
  expect(L.cardText).toContain(C.report.quit);
  expect(L.cardText).toContain(C.report.canNow);
});

/**
 * Standard 6: following on-screen prompts alone does not win. A whole Booth Run where the player only
 * presses fire whenever a tool call or Debrief asks (taking whatever is highlighted) ends with
 * threats left open, and the report lists the right answers.
 */
test('booth run on prompts alone: fire only, the mission is not secured, and the report says why', async ({ page }) => {
  test.setTimeout(1_500_000);
  await boot(page);
  await of(page, 'start', 'vertical', 1, true, 4242);
  const log: string[] = []; const pages: Record<string, string> = {}; let last = '';
  for (let i = 0; i < 2500; i++) {
    const m = await page.evaluate(() => (window as any).__of.mode as string);
    if (m !== 'play') { log.push(`mode ${m}`); break; }
    const s = await of(page, 'state') as any; const L = await learn(page);
    const tag = `${s.stageId}:${s.phase}:${s.stage}:t${Math.floor(s.t / 10)}0:${s.boss ?? '-'}${L.tool ? ':tool-' + L.tool.phase : ''}${s.debrief ? ':debrief' : ''}${L.tipHeld ? ':tip' : ''}${L.card ? ':' + L.card : ''}`;
    if (tag !== last) { log.push(`${i} ${tag}`); last = tag; }
    await of(page, 'godMode');
    if (L.tool) { if (L.tool.phase === 'choose') { await of(page, 'step', 1.3); await fire(page); } else { await of(page, 'step', 1.6); await fire(page); } continue; }
    if (s.debrief) { await of(page, 'step', 1.6); await fire(page); continue; }
    if (L.tipHeld) { await of(page, 'step', 1.6); await fire(page); continue; }
    if (L.card === 'report') { pages[L.cardPage] = L.cardText; await of(page, 'step', 1.6); await fire(page); continue; }
    if (s.phase === 'stage' && s.stage === 'intro') { await of(page, 'skipCards'); continue; }
    if (s.phase === 'stage' && (s.stage === 'run' || s.stage === 'midboss')) {
      if (s.boss) { await of(page, 'beatBoss', 30); continue; } // mid-boss (skipToBoss can't skip a live one)
      if (s.t < 45) { await of(page, 'sim', 1); continue; }
      await of(page, 'skipToBoss'); await of(page, 'sim', 6); await of(page, 'skipCine'); continue;
    }
    if (s.phase === 'stage' && s.stage === 'boss') { await of(page, 'beatBoss', 120); await of(page, 'skipCine'); continue; }
    await of(page, 'sim', 0.5); await of(page, 'step', 0.05);
  }
  writeFileSync(`${OUT}/prompts-only-log.txt`, log.join('\n') + '\n');
  expect(pages.summary, 'report summary page').toBeTruthy();
  expect(pages.summary).toContain(C.report.open);
  expect(pages.summary).not.toContain(C.report.secured);
  expect(pages.missed).toContain(C.report.missed);
  expect(pages.products).toContain(C.report.nextTitle);
});

test('general edition: tool calls and the report work, with no logos', async ({ page }) => {
  test.setTimeout(600_000);
  await boot(page, OPEN);
  await of(page, 'start', 'vertical', 1, true, 9); await of(page, 'skipCards');
  const L = await untilToolCall(page);
  expect(L.tool.options.length).toBe(3);
  expect(await page.locator('.toolcall img').count()).toBe(0);
  await page.screenshot({ path: `${OUT}/toolcall-open.jpg`, quality: 80, timeout: 240_000 });
  await of(page, 'step', 1.3);
  await page.locator(`.toolcall-choice[data-key="${L.tool.right}"]`).dispatchEvent('pointerdown'); await of(page, 'step', 1.0); await fire(page);
  await of(page, 'quit');
  for (let i = 0; i < 4 && await page.evaluate(() => (window as any).__of.mode) === 'play'; i++) { expect(await page.locator('.cards img, .hud-logo').count()).toBe(0); await of(page, 'step', 1.6); await fire(page); }
});
