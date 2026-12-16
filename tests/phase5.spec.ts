import { test, expect, type Page } from './base';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const BUILT = pathToFileURL(resolve('dist/operator-force.html')).href;
const OUT = 'test-output/phase5';
mkdirSync(OUT, { recursive: true });

async function boot(page: Page) {
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BUILT);
  await page.evaluate(() => localStorage.clear());
  await page.waitForFunction(() => (window as any).__of?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__of.setManual(true));
  return errors;
}
const of = (page: Page, fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any).__of[f as string](...(a as unknown[])), [fn, args] as const);

/** RMS and peak of 16-bit stereo PCM after the 44-byte header. */
function levels(wav: Buffer) {
  let sum = 0, peak = 0, clip = 0; const n = (wav.length - 44) / 2;
  for (let i = 44; i < wav.length; i += 2) { const v = Math.abs(wav.readInt16LE(i)) / 32768; sum += v * v; if (v > peak) peak = v; if (v > 0.999) clip++; }
  return { rms: Math.sqrt(sum / n), peak, clipPct: (clip / n) * 100 };
}

test('audio unlocks on first gesture; title then stage music; M/N toggles persist', async ({ page }) => {
  const errors = await boot(page);
  expect((await of(page, 'audio')).state).toBe('none'); // nothing before a gesture
  await page.keyboard.press('Shift');
  await of(page, 'step', 1 / 60);
  await page.waitForFunction(() => (window as any).__of.audio().state === 'running', null, { timeout: 10_000 });
  expect((await of(page, 'audio')).track).toBe('title');
  await page.keyboard.press('m');
  expect((await of(page, 'app')).settings.music).toBe(false);
  await page.keyboard.press('n');
  expect((await of(page, 'app')).settings.sfx).toBe(false);
  await page.keyboard.press('m'); await page.keyboard.press('n');
  const s = (await of(page, 'app')).settings; expect(s.music && s.sfx).toBe(true);
  await page.reload();
  await page.waitForFunction(() => (window as any).__of?.ready === true);
  await of(page, 'start', 'vertical');
  await page.keyboard.press('Shift');
  await of(page, 'step', 1 / 60);
  await page.waitForFunction(() => (window as any).__of.audio().track === 's1', null, { timeout: 10_000 });
  await of(page, 'skipCards'); await of(page, 'skipToBoss');
  // The music switches section on the next bar of the audio clock, which runs in real time, so keep
  // simulating until it has (a bar of the stage 1 track is under 2 s; a fast runner gets through 3 s of sim in less).
  await expect.poll(async () => { await of(page, 'sim', 1 / 10); return (await of(page, 'audio')).section; }, { timeout: 15_000, intervals: [50] }).toBe('boss');
  expect(errors).toEqual([]);
});

const TRACKS = ['title', 's1', 's2', 's3', 's4', 's5', 's6', 'names'] as const;
test('every track renders: loop and boss sections are audible and not clipped', async ({ page }) => {
  test.setTimeout(600_000);
  await boot(page);
  const report: string[] = [];
  for (const track of TRACKS) for (const section of (track === 'title' || track === 'names' ? ['loop'] : ['loop', 'boss'])) {
    const b64 = await of(page, 'renderAudio', { track, section }, 12) as string;
    const wav = Buffer.from(b64, 'base64'); writeFileSync(`${OUT}/${track}-${section}.wav`, wav);
    const l = levels(wav); report.push(`${track}-${section}: rms ${l.rms.toFixed(3)} peak ${l.peak.toFixed(3)} clip ${l.clipPct.toFixed(3)}%`);
    expect(l.rms, `${track}/${section} audible`).toBeGreaterThan(0.02);
    expect(l.clipPct, `${track}/${section} clipping`).toBeLessThan(0.1);
  }
  const sfx = ['shot', 'laser', 'missile', 'beam', 'chargeFull', 'pickupP', 'pickupGold', 'pickupCrystal', 'bomb', 'explodeS', 'explodeM', 'explodeL', 'hit', 'siren', 'medal', 'tip', 'debriefOk', 'debriefNo', 'confirm'];
  for (const n of sfx) {
    const wav = Buffer.from(await of(page, 'renderAudio', { sfx: [n] }, 2.5) as string, 'base64');
    writeFileSync(`${OUT}/sfx-${n}.wav`, wav); const l = levels(wav);
    report.push(`sfx ${n}: rms ${l.rms.toFixed(3)} peak ${l.peak.toFixed(3)}`);
    expect.soft(l.peak, `sfx ${n} audible`).toBeGreaterThan(['shot', 'laser', 'missile'].includes(n) ? 0.03 : 0.05); // rapid-fire weapons sit under the mix on purpose
  }
  writeFileSync(`${OUT}/levels.txt`, report.join('\n') + '\n');
});
