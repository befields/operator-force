import './assets/fonts.css';
import './ui/styles.css';
import content from './content/content.json';
import { createRenderer, MAX_PIXEL_RATIO } from './render/renderer';
import { createPost } from './render/post';
import { createTitleScene } from './render/titleScene';
import { mountTitle } from './ui/title';
import { Hud } from './ui/hud';
import { mountTouch } from './ui/touch';
import { NameEntry } from './ui/nameEntry';
import { Admin } from './ui/admin';
import { buildScores } from './ui/screens';
import { el } from './ui/dom';
import { Input } from './core/input';
import { installDemoGuard } from './core/demoGuard';
import { blockWrites } from './core/storage';
import { startLoop } from './core/loop';
import { AutoQuality, type QualityLevel } from './core/autoQuality';
import { loadEmbeddedModels } from './render/glb';
import { Run, type RunResult } from './game/run';
import { Autopilot } from './game/autopilot';
import { projectedFraction } from './render/measure';
import { installTestHooks } from './testHooks';
import { installKeyHints } from './ui/keyHints';
import { insert, loadTables, makeRecord, persistent, qualifies, saveTables, type Tables } from './data/scores';
import { loadSettings, saveSettings, type Settings } from './data/settings';
import { engine, music, sfx } from './audio';
import { mountAudioCtl } from './ui/audioCtl';

type Mode = 'title' | 'play' | 'attract' | 'names' | 'scores';
declare global { interface Window { __of?: Record<string, unknown> & { ready: boolean } } }

// Attract (demo) mode URL options: ?demo=1 starts the demo after 2 s on the title and loops it (for recording or
// embedding; muted); &label=0 hides the DEMO label. Read once at start-up; nothing from the URL reaches the page as text.
const params = new URLSearchParams(location.search);
const DEMO_URL = params.get('demo') === '1';
const DEMO_LABEL = params.get('label') !== '0';
const DEMO_URL_IDLE = 2;
/** The player's own reduced-motion preference: the idle demo never starts by itself then (?demo=1 still does). */
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// First listener on the page: while the demo runs, the input that ends it goes nowhere else.
installDemoGuard(window, { active: () => mode === 'attract', exit: () => exitDemo(), activity: () => { idle = 0; } });

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const { renderer, envMap } = createRenderer(canvas);
const input = new Input();
installKeyHints(ui, input);
const title = createTitleScene(envMap);
const post = createPost(renderer, title.scene, title.camera, [0.6, 0.5, 0.8]);
const titleEl = mountTitle(ui);
const hud = new Hud(ui); hud.show(false); hud.setPaused(false);
const touchEl = mountTouch(ui, input, { a: content.controls.touchA, b: content.controls.touchB, c: content.controls.touchC, pause: content.controls.touchPause });
const names = new NameEntry(ui);
const attractTag = el('div', 'attract-tag', undefined, ui); attractTag.hidden = true;
el('b', undefined, content.attract.demo, attractTag); el('span', undefined, content.attract.press, attractTag);
const exitHint = el('div', 'exit-hint', content.admin.exitHint, ui);

let settings: Settings = loadSettings();
let tables: Tables = loadTables();
const admin = new Admin(ui, {
  get settings() { return settings; }, get tables() { return tables; }, get persistent() { return persistent(); },
  applySettings(s) { settings = s; saveSettings(s); applySettings(); },
  setTables(t) { tables = t; saveTables(t); refreshHi(); },
  keyFor: (p, act) => input.keyFor(p, act),
});

let mode: Mode = 'title', paused = false, t = 0, frames = 0, idle = 0;
let run: Run | null = null;
let overlay: HTMLElement | null = null, overlayT = 0;
let pending: RunResult[] = []; let lastRank = -1; let lastMode = settings.mode;
const pilot = new Autopilot(0);
let attractStep = 0, attractT = 0;
/** ?demo=1 only: a player ended the demo, so the title waits the normal idle time before the loop resumes. */
let demoInterrupted = false;

// ---- audio: the context starts on the first user gesture (browser autoplay rules)
const unlock = () => { engine.unlock(); };
for (const ev of ['keydown', 'pointerdown', 'touchstart'] as const) addEventListener(ev, unlock, { capture: true, passive: true });
engine.onStart = () => { engine.setVolumes(settings.volume, settings.music, settings.sfx); music.play(mode === 'play' && run ? (run.stage.id as 's1') : mode === 'names' || mode === 'scores' ? 'names' : 'title', 'loop'); };
const audioSet = (v: { music: boolean; sfx: boolean; volume: number }) => { settings = { ...settings, ...v }; saveSettings(settings); engine.setVolumes(settings.volume, settings.music, settings.sfx); titleAudio.refresh(); pauseAudio.refresh(); };
const titleAudio = mountAudioCtl(titleEl.querySelector('.title-bottom') ?? titleEl, () => settings, audioSet);
const pauseAudio = mountAudioCtl(hud.root, () => settings, audioSet); pauseAudio.root.classList.add('pause-audio'); pauseAudio.root.hidden = true;
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || names.active || admin.active) return;
  if (e.code === 'KeyM') audioSet({ music: !settings.music, sfx: settings.sfx, volume: settings.volume });
  if (e.code === 'KeyN') audioSet({ music: settings.music, sfx: !settings.sfx, volume: settings.volume });
});

const autoQ = new AutoQuality();
/** Effective preset: Auto follows the frame-time probe; others are fixed. */
const qualityLevel = (): QualityLevel => (settings.quality === 'auto' ? autoQ.level : settings.quality);
const pixelRatio = () => { const q = qualityLevel(); return Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO, q === 'low' ? 1 : q === 'medium' ? 1.5 : 9); };
function applyQuality() {
  const q = qualityLevel();
  renderer.shadowMap.enabled = q !== 'low'; // programs recompile on the next frame
  document.documentElement.dataset.quality = q;
  renderer.setPixelRatio(pixelRatio()); resize();
}

function applySettings() {
  engine.setVolumes(settings.volume, settings.music, settings.sfx); titleAudio?.refresh();
  input.setKeyMap(settings.keys);
  document.documentElement.dataset.kiosk = settings.kiosk ? '1' : '0';
  document.documentElement.dataset.reduceFlash = settings.reduceFlash ? '1' : '0';
  document.documentElement.dataset.colorblind = settings.colorblind ? '1' : '0';
  exitHint.hidden = settings.kiosk;
  if (settings.quality !== 'auto') autoQ.locked = true; else if (autoQ.locked && autoQ.level === 'high') autoQ.reset();
  applyQuality();
}
addEventListener('contextmenu', (e) => { if (settings.kiosk) e.preventDefault(); });

function refreshHi() {
  const hi = Math.max(tables.booth[0]?.score ?? 0, tables.full[0]?.score ?? 0);
  const hiEl = titleEl.querySelector('.hi'); if (hiEl) hiEl.textContent = `HI ${String(hi).padStart(6, '0')}`;
  return hi;
}

function resize() {
  const w = innerWidth, h = innerHeight, pr = pixelRatio();
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); post.setSize(w, h, pr);
  if (run) { run.world.resize(w, h); hud.applyLayout(run.world.orientation, run.world.layout); }
}
addEventListener('resize', resize);

function newRun(demo: boolean, coach = !demo, seed?: number): Run {
  run?.dispose();
  const r = new Run(envMap, input, hud, settings.difficulty, settings.mode, demo, coach, seed);
  r.hiScore = refreshHi();
  r.onView = (w) => post.setView(w.scene, w.camera, w.env.bloom);
  r.onComplete = (res) => { const m = r.mode; r.dispose(); run = null; if (r.demo) toTitle(); else endRun(res, m); };
  return r;
}
function showRun(r: Run) {
  titleEl.hidden = true; hud.show(true); hud.setPaused(false);
  const w = r.world; w.resize(innerWidth, innerHeight);
  hud.applyLayout(w.orientation, w.layout);
  post.setView(w.scene, w.camera, w.env.bloom);
}
/** Start a run. Players always get coaching (tool calls, pausing tips); test hooks may turn it off to test the shooter alone. */
function startRun(players: 1 | 2, coach = true, seed?: number) {
  clearOverlay(); attractTag.hidden = true; exitHint.hidden = true;
  if (!run || run.demo || (run.coach !== null) !== coach || seed !== undefined) run = newRun(false, coach, seed);
  mode = 'play'; paused = false; touchEl.style.display = '';
  showRun(run);
  input.p2Joined = players === 2;
  run.start(players);
}
function toTitle() {
  clearOverlay(); attractTag.hidden = true; names.close();
  if (mode === 'attract') { blockWrites(false); engine.setVolumes(settings.volume, settings.music, settings.sfx); }
  if (run) { run.dispose(); run = null; }
  music.play('title', 'loop'); pauseAudio.root.hidden = true; paused = false;
  mode = 'title'; idle = 0; titleEl.hidden = false; exitHint.hidden = settings.kiosk; hud.show(false); touchEl.style.display = 'none';
  post.setView(title.scene, title.camera, [0.6, 0.5, 0.8]);
  refreshHi();
}
function clearOverlay() { overlay?.remove(); overlay = null; }

// ---- end of run: name entry for each qualifying pilot, then the table
function endRun(res: RunResult[], m: typeof settings.mode) {
  lastMode = m; lastRank = -1;
  pending = res.filter((r) => qualifies(tables, m, r.score));
  hud.show(false); touchEl.style.display = 'none';
  post.setView(title.scene, title.camera, [0.6, 0.5, 0.8]);
  nextName();
}
function nextName() {
  const r = pending.shift();
  if (!r) { showScores(lastMode, lastRank); return; }
  sfx.play('medal'); music.play('names', 'loop');
  mode = 'names'; titleEl.hidden = true;
  const rank = tables[lastMode].filter((x) => x.score >= r.score).length;
  names.open(r.pilot, r.score, rank, (name) => {
    sfx.play('confirm');
    lastRank = insert(tables, makeRecord(lastMode, name, r.score, r.stage, r.medals, r.kits));
    saveTables(tables); refreshHi(); nextName();
  });
}
function showScores(m: typeof settings.mode, hl: number) {
  clearOverlay(); mode = 'scores'; overlayT = 0; titleEl.hidden = true;
  overlay = buildScores(ui, tables, m, hl, !persistent());
}

// ---- attract mode: about 38 s of real play (Stage 1, then Stage 4) flown by the autopilot, then back to the title.
// Nothing is saved while it runs (storage writes are blocked), and with ?demo=1 it is muted.
function attract() {
  mode = 'attract'; exitHint.hidden = true; attractStep = 0; attractT = 0; titleEl.hidden = true; attractTag.hidden = !DEMO_LABEL;
  demoInterrupted = false; blockWrites(true);
  if (DEMO_URL) engine.setVolumes(settings.volume, false, false);
  attractScene();
}
function attractScene() {
  clearOverlay(); attractT = 0;
  if (attractStep === 0 || !run) { run = newRun(true); showRun(run); run.start(1); run.world.god = true; }
  if (attractStep === 1) { run.jumpTo('s4'); showRun(run); run.world.god = true; }
  // demo pilots start powered up so the kits are on show
  const w = run.world, p = w.pilots[0];
  if (attractStep === 0) for (let i = 0; i < 2; i++) p.kit?.onPickup(p, 'P', w);
  else { for (let i = 0; i < 3; i++) p.kit?.onPickup(p, 'crystal', w, i % 3); p.kit?.onPickup(p, 'bit', w); p.kit?.onPickup(p, 'bit', w); p.kit?.onPickup(p, 'missile', w); }
}
/** Seconds of each demo scene: Stage 1, then Stage 4. */
const ATTRACT_LEN = [20, 18];
/** A player's key, click, tap or pad press ends the demo; the guard (or update) has already swallowed it. */
function exitDemo() {
  if (mode !== 'attract') return;
  if (DEMO_URL) demoInterrupted = true;
  toTitle();
}

function anyInput(): boolean {
  const [p1, p2] = input.pads;
  return p1.aDown || p1.bDown || p1.start || p2.aDown || p2.bDown || Math.abs(p1.x) + Math.abs(p1.y) > 0.5;
}

function update(dt: number) {
  input.poll();
  music.tick();
  if (!engine.ctx && (input.pads[0].aDown || input.pads[1].aDown || input.pads[0].start)) engine.unlock();
  const [p1, p2] = input.pads;
  if (admin.active) return;
  if (mode === 'title') {
    t += dt; title.update(t, innerWidth / Math.max(1, innerHeight));
    idle += dt;
    if (anyInput() || p1.any) idle = 0;
    if (p1.aDown || p1.start) startRun(1); else if (p2.aDown) startRun(2);
    else if (DEMO_URL && !demoInterrupted ? idle > DEMO_URL_IDLE : (DEMO_URL || (settings.attract && !reducedMotion())) && idle > settings.idle) attract();
    return;
  }
  if (mode === 'attract') {
    if (anyInput()) { exitDemo(); return; }
    attractT += dt;
    if (attractT > ATTRACT_LEN[attractStep]) {
      attractStep++;
      if (attractStep >= ATTRACT_LEN.length) toTitle(); else attractScene();
      return;
    }
    if (run) { pilot.drive(run.world, p1, dt); run.world.god = true; run.update(dt); }
    else { t += dt; title.update(t, innerWidth / Math.max(1, innerHeight)); }
    return;
  }
  if (mode === 'names') { t += dt; title.update(t, innerWidth / Math.max(1, innerHeight)); names.update(dt, input.pads); return; }
  if (mode === 'scores') {
    t += dt; title.update(t, innerWidth / Math.max(1, innerHeight)); overlayT += dt;
    if ((overlayT > 0.6 && (p1.aDown || p2.aDown || p1.start)) || overlayT > 20) toTitle();
    return;
  }
  if (!run) return;
  if (p1.start || p2.start) setPause(!paused);
  if (paused) { if (p1.bDown || p2.bDown) quitRun(); return; }
  if (p2.aDown && !run.world.pilots[1].joined) { input.p2Joined = true; run.joinP2(); }
  run.update(dt);
}
function setPause(p: boolean, auto = false) {
  if (!run || mode !== 'play') return;
  paused = p; hud.setPaused(p, auto); pauseAudio.root.hidden = !p; pauseAudio.refresh();
  if (!p) { try { window.focus(); } catch { /* ignore */ } }
}
/** End the run from the pause screen: the report still shows (what you missed, products, next step). */
function quitRun() { if (!run || mode !== 'play') return; setPause(false); run.quit(); }
hud.onQuit = quitRun;
addEventListener('keydown', (e) => { if (e.code === 'KeyQ' && paused && !e.ctrlKey && !e.metaKey && !e.altKey) quitRun(); });
// Resume by clicking the paused panel (gives keyboard focus back to the game, e.g. inside an embedding page).
hud.onResume = () => setPause(false);
// Auto-pause when the page loses keyboard focus (Esc or a click outside an embedding frame, alt-tab, tab switch).
addEventListener('blur', () => { if (mode === 'play' && run && !paused) setPause(true, true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && run && !paused) setPause(true, true); });
function render(_alpha = 0, dtReal = 0) {
  if (settings.quality === 'auto' && autoQ.sample(dtReal)) applyQuality();
  if ((mode === 'play' || mode === 'attract') && run) { run.world.sync(); run.director.apply(); }
  post.render(performance.now() / 1000);
  frames++;
}

// "TAP TO START": a tap or click on the title starts a one-player run (not on the logo, which opens admin
// after 5 taps, and not on the sound buttons or volume slider)
titleEl.addEventListener('click', (e) => {
  if (mode !== 'title' || admin.active || names.active) return;
  if ((e.target as Element | null)?.closest('.logo-wrap, .audio-ctl, button, input, label, select, a')) return;
  startRun(1);
});

// ---- admin: Ctrl+Shift+A, or 5 taps on the title logo within 3 s
addEventListener('keydown', (e) => { if (e.ctrlKey && e.shiftKey && e.code === 'KeyA') { e.preventDefault(); admin.toggle(); } });
const taps: number[] = [];
titleEl.querySelector('.logo-wrap')?.addEventListener('pointerdown', () => {
  const now = performance.now(); taps.push(now); while (taps.length && now - taps[0] > 3000) taps.shift();
  if (taps.length >= 5) { taps.length = 0; admin.open(); }
});

resize(); applySettings(); toTitle();
const loop = startLoop(update, render);
loadEmbeddedModels().catch(() => undefined); // optional GLBs (none by default); stages built later pick them up
// The test API (window.__of) exists only in an automated browser (navigator.webdriver: Playwright, Puppeteer),
// never for a player at a booth, where it would let anyone read answers or post scores from the console.
document.fonts.ready.then(() => {
  if (navigator.webdriver) installTestHooks({ loop, getRun: () => run, startRun, quitRun, setPause: (p: boolean) => setPause(p), input, get frames() { return frames; }, get mode() { return mode; }, projectedFraction,
    app: { names, admin, toTitle, attract, endRun: (r: RunResult[]) => endRun(r, settings.mode), get tables() { return tables; }, get settings() { return settings; }, get idle() { return idle; }, quality: () => ({ setting: settings.quality, level: qualityLevel(), locked: autoQ.locked, shadows: renderer.shadowMap.enabled, pixelRatio: renderer.getPixelRatio() }), audio: () => ({ state: engine.ctx?.state ?? 'none', track: music.track, section: music.section }) } });
});
