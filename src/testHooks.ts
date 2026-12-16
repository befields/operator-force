import { BOLT_VIS } from './render/fx';
import { embeddedKeys } from './render/glb';
import * as THREE from 'three';
import type { Input } from './core/input';
import type { Run, RunResult, StageId } from './game/run';
import type { Tables } from './data/scores';
import type { Settings } from './data/settings';
import type { WingmanKit } from './game/kits/wingman';
import type { PodKit } from './game/kits/pod';
import type { PickupKind } from './game/world';
import { SprawlDrone } from './game/enemies4';
import type { projectedFraction as PF } from './render/measure';
import { toWorld } from './core/scaler';
import { DriftDrone } from './game/enemies1';
import { renderWav } from './audio/render';

/** Test-only API on window.__of (used by Playwright). Not reachable from gameplay input. */
export interface AppHooks {
  names: { active: boolean; value: string; type(s: string): void };
  admin: { active: boolean; open(): void; close(): void };
  toTitle(): void; attract(): void; endRun(r: RunResult[]): void;
  readonly tables: Tables; readonly settings: Settings; readonly idle: number; audio(): { state: string; track: string | null; section: string | null };
  quality(): { setting: string; level: string; locked: boolean; shadows: boolean; pixelRatio: number };
}
/** Test autopilot aim: a live, hittable boss part (armor first), else null. */
function bossTarget(w: Run['world']) {
  let best: { x: number; y: number } | null = null;
  for (let i = 0; i < w.enemies.count; i++) { const e = w.enemies.items[i]; if (!e.boss || e.dead || e.immune || e.hp > 1e6) continue; if (!best || e.def.beamOnly) best = { x: e.x, y: e.y }; if (e.def.beamOnly) break; }
  return best;
}
export function installTestHooks(ctx: { loop: { setManual(m: boolean): void; step(s: number): void; simulate(s: number): void }; getRun(): Run | null; startRun(p: 1 | 2, coach?: boolean, seed?: number): void; quitRun(): void; setPause(p: boolean): void; input: Input; readonly frames: number; readonly mode: string; projectedFraction: typeof PF; app: AppHooks }) {
  const run = () => { const r = ctx.getRun(); if (!r) throw new Error('no run'); return r; };
  window.__of = {
    ready: true,
    get frames() { return ctx.frames; },
    get mode() { return ctx.mode; },
    setManual: (m: boolean) => ctx.loop.setManual(m),
    step: (s: number) => ctx.loop.step(s),
    sim: (s: number) => ctx.loop.simulate(s),
    app: () => ({ names: ctx.app.names.active, name: ctx.app.names.value, admin: ctx.app.admin.active, tables: ctx.app.tables, settings: ctx.app.settings, idle: ctx.app.idle, quality: ctx.app.quality() }),
    typeName: (s: string) => ctx.app.names.type(s),
    audio: () => ctx.app.audio(),
    renderAudio: async (what: Parameters<typeof renderWav>[0], seconds: number) => {
      const b = await renderWav(what, seconds); let out = '';
      for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode(...b.subarray(i, i + 0x8000));
      return btoa(out);
    },
    endRun: (r: RunResult[]) => ctx.app.endRun(r),
    toTitle: () => ctx.app.toTitle(),
    attract: () => ctx.app.attract(),
    /** Older specs test the shooter alone (no tool calls, tips don't hold play); pass coach = true to play the real thing. */
    start: (o: string, players = 1, coach = false, seed?: number) => { ctx.startRun(players as 1 | 2, coach, seed); if (o === 'horizontal') run().jumpTo('s4'); },
    /** Learning state: the open tool call (product keys in on-screen order, highlighted index, right key), held tip, coach record. */
    learn: () => {
      const r = run(); const tc = r.toolCall; const c = r.coach;
      return {
        tool: tc.active ? { phase: tc.phaseName, id: tc.current?.id ?? null, options: tc.options, selected: tc.selected, right: tc.current?.tools[0] ?? null, text: (document.querySelector('.toolcall-card') as HTMLElement | null)?.innerText ?? '' } : null,
        tipHeld: r.heldTip, phase: r.phase, endKind: r.endKind,
        card: r.cards.kind, cardText: (r.cards.root.querySelector('.card') as HTMLElement | null)?.innerText ?? '', cardPage: (r.cards.root.querySelector('.card') as HTMLElement | null)?.dataset.page ?? null,
        coach: c ? { secured: c.secured, stats: c.toolStats, pendingTools: c.pendingTools.map((t) => t.id), pendingQuiz: c.pendingQuiz.map((q) => q.id),
          tools: [...c.tools.values()].map((t) => ({ id: t.threat.id, picks: t.picks, first: t.first, solved: t.solved })), quiz: [...c.quiz.values()].map((q) => ({ id: q.item.id, picks: q.picks, first: q.first, solved: q.solved })) } : null,
      };
    },
    quit: () => ctx.quitRun(),
    pause: (p: boolean) => ctx.setPause(p),
    skipCards: () => { const r = run(); r.cards.clear(); if (r.stage.state === 'intro') r.stage.begin(r.world); },
    skipToBoss: () => { const r = run(); r.stage.skipToBoss(r.world); },
    jump: (id: StageId) => { run().jumpTo(id); },
    skipToMid: () => { const r = run(); (r.stage as unknown as { skipToMid?(w: unknown): void }).skipToMid?.(r.world); },
    stats: () => { const r = run(); return { ...r.world.stats, medals: r.medalLog, order: r.stageOrder, kit: r.kitId }; },
    skipCine: () => { const r = run(); let n = 0; while (r.director.active && n++ < 4) r.director.finish(); },
    give: (kind: PickupKind, variant = 0, n = 1) => { const w = run().world; for (const p of w.pilots) if (p.joined) for (let i = 0; i < n; i++) p.kit?.onPickup(p, kind, w, variant); },
    pod: () => { const k = run().world.pilots[0].kit as PodKit; return { state: k.state, side: k.side, x: k.pod.x, y: k.pod.y, ...k.rules }; },
    state: () => { const r = run(); const w = r.world; return { phase: r.phase, stageId: r.stage.id, orient: w.orientation, cine: r.director.kind, debrief: r.debrief.active, answer: r.debrief.answerIndex, weak: r.stage.bossRef?.weakPoint() ?? null, target: bossTarget(w), mode: ctx.mode, cards: r.cards.active, stage: r.stage.state, t: r.stage.t, boss: w.boss?.name ?? null, bossHp: w.boss?.hp() ?? 0, enemies: w.enemies.count, bolts: w.bolts.count, p1: { score: w.pilots[0].score, lives: w.pilots[0].lives, x: w.pilots[0].x, y: w.pilots[0].y, ...(w.pilots[0].kit as unknown as { rules: object }).rules } }; },
    giveP: (n: number) => { const w = run().world; for (const p of w.pilots) if (p.joined) for (let i = 0; i < n; i++) p.kit?.onPickup(p, 'P', w); },
    helpers: () => { const w = run().world; const k = w.pilots[0].kit as any; return { shipScale: w.shipScale, shipWidth: w.shipWidth, n: k.rules.helpers, objs: k.helperObjs.map((o: THREE.Object3D) => ({ v: o.visible, inScene: !!o.parent, s: o.scale.x, p: o.position.toArray().map((n) => +n.toFixed(2)) })), ship: w.pilots[0].root.position.toArray().map((n) => +n.toFixed(2)), hp: k.helperPos }; },
    bossPhase: (n: number) => { const w = run().world; (w.boss as unknown as { testPhase?(w: unknown, n: number): void } | null)?.testPhase?.(w, n); },
    /** Test hook: hit every exposed boss part hard (respecting phases), simulating between hits, until the stage clears. */
    beatBoss: (maxS = 90) => {
      const r = run(); const w = r.world; let t = 0;
      while (t < maxS && r.stage.state !== 'clear' && r.phase === 'stage') {
        for (let i = 0; i < w.enemies.count; i++) { const e = w.enemies.items[i]; if (e.boss && !e.dead && !e.immune) w.damage(e, 1e6, 0, true, e.def.armor === 'bomb' ? 'bomb' : 'patch'); }
        ctx.loop.simulate(0.25); t += 0.25;
      }
      return { t, state: r.stage.state, phase: r.phase };
    },
    world: () => run().world,
    embedded: () => embeddedKeys(),
    pads: () => ctx.input.pads.map((p) => ({ x: p.x, y: p.y, a: p.a, b: p.b })),
    /** Readability probe: clear the field, place stationary bolts of every colour on a grid away from the ship, draw one frame, return their screen circles. */
    contrastProbe: () => {
      const r = run(); const w = r.world; const g = w.geom; w.clearAll();
      const cols = ['#ff3ad0', '#ff7a1a', '#3ad8ff', '#f2f4f8', '#ff2a4a', '#ffb030'];
      const p = w.pilots[0]; const v = w.orientation === 'vertical'; const out: { x: number; y: number; r: number; color: string }[] = [];
      let k = 0;
      for (let ix = 0; ix < 5; ix++) for (let iy = 0; iy < 4; iy++) {
        const x = (-0.7 + ix * 0.35) * g.hw, y = v ? (-0.5 + iy * 0.4) * g.hh : (-0.42 + iy * 0.3) * g.hh;
        if (Math.hypot(x - p.x, y - p.y) < 2.5) continue;
        const c = cols[k++ % cols.length]; w.bolt(x, y, 0, 0, c);
      }
      ctx.loop.step(1 / 60);
      const cam = w.camera; const L = w.layout; const P = new THREE.Vector3(), Q = new THREE.Vector3();
      for (let i = 0; i < w.bolts.count; i++) {
        const b = w.bolts.items[i];
        toWorld(g, b.x, b.y, P, 0.06); const comp = Math.max(0.85, Math.min(1.6, cam.position.distanceTo(P) / cam.position.distanceTo(toWorld(g, 0, 0, Q, 0)))); Q.copy(P).addScaledVector(g.U, b.size * 0.5 * comp * BOLT_VIS);
        P.project(cam); Q.project(cam);
        const sx = (P.x + 1) / 2 * L.vw, sy = (1 - P.y) / 2 * L.vh, qx = (Q.x + 1) / 2 * L.vw, qy = (1 - Q.y) / 2 * L.vh;
        out.push({ x: sx, y: sy, r: Math.hypot(qx - sx, qy - sy) * 2, color: b.color });
      }
      return out;
    },
    kill: () => { const w = run().world; w.killPilot(w.pilots[0]); },
    godMode: () => { run().world.god = true; },
    /** c (charge) defaults to a, so older tests that hold fire also charge the beam. */
    pad: (x: number, y: number, a: boolean, b = false, c: boolean = a) => { ctx.input.touch.active = true; ctx.input.touch.sx = x; ctx.input.touch.sy = y; ctx.input.touch.a = a; ctx.input.touch.b = b; ctx.input.touch.c = c; },
    measure: () => {
      const w = run().world; w.sync();
      const p = w.pilots[0]; p.root.updateMatrixWorld(true);
      const fr = ctx.projectedFraction(p.root, w.camera); const L = w.layout;
      const ship = { w: fr.w * L.vw, h: fr.h * L.vh, cx: (fr.cx + 1) / 2 * L.vw, cy: (1 - fr.cy) / 2 * L.vh };
      return { orient: w.orientation, layout: L, ship, shipFracOfRegionW: ship.w / L.region.w, hw: w.geom.hw, hh: w.geom.hh };
    },
    /** Stage 1 tableau matching reference/gameplay-vertical.jpg: boss at top, drone arcs, 2 players with helpers, P2 beam, bullet fans. */
    parityStage1: () => {
      const r = run(); const w = r.world; const g = w.geom;
      r.cards.clear(); r.stage.skipToBoss(w);
      w.join(1);
      for (const p of w.pilots) { for (let i = 0; i < 2; i++) p.kit?.onPickup(p, 'P', w); p.invuln = 0; }
      r.update(1 / 60);
      for (let i = 0; i < 200; i++) r.update(1 / 60); // boss slides in
      while (r.director.active) r.director.finish();
      w.bolts.clear(); w.events.length = 0;
      w.pilots[0].x = -g.hw * 0.17; w.pilots[0].y = -g.hh * 0.72; w.pilots[1].x = g.hw * 0.33; w.pilots[1].y = -g.hh * 0.75;
      const arc = [[-0.5, 0.16], [-0.34, 0.2], [-0.17, 0.22], [0.0, 0.2], [0.17, 0.22], [0.34, 0.2], [0.5, 0.16], [-0.7, -0.08], [-0.6, -0.18], [-0.5, -0.1], [0.6, -0.12], [0.7, -0.02], [0.55, 0.04]];
      for (const [x, y] of arc) { const e = w.spawnEnemy({ ...DriftDrone, update() {} }, x * g.hw, y * g.hh); if (e) e.rotY = (x * 7) % 0.4; }
      for (let i = 0; i < 22; i++) { const a = -1.2 + i * 0.11; w.bolt(Math.sin(a) * (g.hw * 0.62 + (i % 3) * 0.6), g.hh * 0.35 - Math.cos(a) * (1.4 + (i % 3) * 0.8), 0, 0, i % 2 ? '#ff3ad0' : '#ff7a1a'); }
      for (let i = 0; i < 9; i++) w.bolt(-g.hw * 0.6 + i * 0.25, g.hh * 0.02 + Math.sin(i) * 0.3, 0, 0, '#ff7a1a');
      (w.pilots[1].kit as WingmanKit).rules.charge = 1; w.startBeam(w.pilots[1], 5, 0);
      w.beams[1].sweep = false;
      for (let k = 0; k < 30; k++) { ctx.input.touch.active = true; ctx.input.touch.a = true; r.update(1 / 60); w.pilots[0].invuln = 1e9; }
      w.pilots[0].invuln = 0; w.pilots[1].invuln = 0;
      w.boom.spawn(toWorld(g, g.hw * 0.33, g.hh * 0.05, new THREE.Vector3(), 0.3), 0.55);
      w.boom.spawn(toWorld(g, -g.hw * 0.62, -g.hh * 0.1, new THREE.Vector3(), 0.3), 0.45);
      for (let k = 0; k < 6; k++) w.boom.update(1 / 60);
      ctx.input.touch.a = false;
    },
    /** Stage 4 tableau matching reference/gameplay-horizontal.jpg: P1 beam into the eye, launched gold pod, drone waves, boss bullet arcs. */
    parityStage4: () => {
      const r = run(); r.jumpTo('s4'); const w = r.world; const g = w.geom;
      r.cards.clear(); r.stage.begin(w); r.stage.skipToBoss(w); w.join(1); w.god = true;
      for (let i = 0; i < 330; i++) { r.update(1 / 60); if (r.director.active) r.director.finish(); }
      for (let i = 0; i < w.enemies.count; i++) { const e = w.enemies.items[i]; if (e.def.name === 'tangle armor' || e.def.name === 'zombie vm' || e.def.name === 'sprawl drone') w.killEnemy(e, 0); }
      for (let i = 0; i < 60; i++) { r.update(1 / 60); if (r.director.active) r.director.finish(); }
      w.bolts.clear(); w.shots.clear(); w.events.length = 0;
      const [p1, p2] = w.pilots, k1 = p1.kit as PodKit, k2 = p2.kit as PodKit;
      for (let i = 0; i < 3; i++) k1.onPickup(p1, 'crystal', w, 2);
      k1.onPickup(p1, 'bit', w); k1.onPickup(p1, 'bit', w); k1.onPickup(p1, 'missile', w);
      for (let i = 0; i < 2; i++) k2.onPickup(p2, 'crystal', w, 0);
      p1.x = -g.hw * 0.75; p1.y = g.hh * 0.1; p2.x = -g.hw * 0.66; p2.y = -g.hh * 0.42;
      k1.state = 'free'; k1.pod.x = -g.hw * 0.13; k1.pod.y = g.hh * 0.43;
      k2.state = 'attached'; k2.side = 1;
      for (const [i, b] of k1.bitPos.entries()) { b.x = p1.x - 0.2; b.y = p1.y + (i === 0 ? 1 : -1) * w.shipWidth * 0.62; }
      for (let i = 0; i < 9; i++) { const e = w.spawnEnemy({ ...SprawlDrone, update(en) { en.rotY = Math.PI; } }, -g.hw * 0.12 + i * g.hw * 0.08, -g.hh * 0.18 + Math.sin(i * 0.8) * g.hh * 0.36); if (e) e.fire = 99; }
      for (let i = 0; i < 4; i++) { const e = w.spawnEnemy({ ...SprawlDrone, update(en) { en.rotY = Math.PI; } }, g.hw * 0.12 + i * g.hw * 0.075, g.hh * 0.62 - i * 0.2); if (e) e.fire = 99; }
      const bc = (r.stage.bossRef?.centre?.() ?? { x: g.hw * 0.6, y: 0 });
      for (let i = 0; i < 26; i++) { const a = Math.PI * (0.7 + i * 0.024); w.bolt(bc.x + 1.2 + Math.cos(a) * (2.6 + (i % 3) * 1.2), Math.sin(a) * (2.4 + (i % 3) * 0.9) * (i % 2 ? 1 : -1), 0, 0, i % 2 ? '#ff3ad0' : '#ff7a1a'); }
      for (let i = 0; i < 8; i++) w.bolt(-0.5 + i * 0.8, -1.2 + Math.sin(i * 0.8 + 0.5) * 2.4 + 0.4, 0, 0, '#ff7a1a');
      w.startBeam(p1, 5, 0, 1.4);
      for (let k = 0; k < 40; k++) {
        ctx.input.touch.active = true; ctx.input.touch.a = k % 6 === 0; r.update(1 / 60);
        if (k % 6 === 0) (k1 as unknown as { volley(p: unknown, w: unknown): void }).volley(p1, w);
        if (k % 6 === 0) (k2 as unknown as { volley(p: unknown, w: unknown): void }).volley(p2, w);
        p1.x = -g.hw * 0.75; p1.y = g.hh * 0.1; p2.x = -g.hw * 0.66; p2.y = -g.hh * 0.42; k1.pod.x = -g.hw * 0.13; k1.pod.y = g.hh * 0.43;
        if (r.director.active) r.director.finish();
      }
      ctx.input.touch.a = false;
      w.boom.spawn(toWorld(g, g.hw * 0.37, g.hh * 0.02, new THREE.Vector3(), 0.3), 0.7);
      w.boom.spawn(toWorld(g, -g.hw * 0.2, -g.hh * 0.15, new THREE.Vector3(), 0.3), 0.5);
      for (let k = 0; k < 6; k++) w.boom.update(1 / 60);
    },
  };
}
