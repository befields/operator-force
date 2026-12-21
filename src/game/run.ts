import type * as THREE from 'three';
import content from '../content/content.json';
import type { Input } from '../core/input';
import { makeRng } from '../core/rng';
import type { Hud } from '../ui/hud';
import { Cards, type CardSpec } from '../ui/cards';
import { el } from '../ui/dom';
import { disposeTree } from '../render/dispose';
import { brandIcon } from '../ui/brand';
import { Debrief, type DebriefQuestion } from '../ui/debrief';
import { ToolCall } from '../ui/toolCall';
import { Coach, type Product, type QuizItem, type Threat } from './coach';
import { buildReport, type EndKind } from '../ui/report';
import { Stage1 } from './stages/stage1';
import { Stage4 } from './stages/stage4';
import { Stage2 } from './stages/stage2';
import { Stage3 } from './stages/stage3';
import { Stage5 } from './stages/stage5';
import { Stage6 } from './stages/stage6';
import { MeterKit } from './kits/meter';
import { UptimeKit } from './kits/uptime';
import { FullStackKit } from './kits/fullstack';
import { medalsFor, type StageMedals } from './medals';
import type { Stage } from './stages/stage';
import { WingmanKit } from './kits/wingman';
import { PodKit } from './kits/pod';
import { Director } from './director';
import type { World, Pilot } from './world';
import type { Difficulty } from './tuning';
import type { Slot } from './kits/meterRules';
import type { RunMode } from '../data/scores';
import { music, sfx } from '../audio';
import type { TrackId } from '../audio/music';

export interface RunResult { pilot: number; score: number; stage: number; medals: number; kits: Record<string, number>; gameOver: boolean }

type TipKey = keyof typeof content.techTips;
export type KitId = 'wingman' | 'meter' | 'uptime' | 'pod' | 'fullstack';
export type StageId = 's1' | 's2' | 's3' | 's4' | 's5' | 's6';
export const KIT_OF: Record<StageId, KitId> = { s1: 'wingman', s2: 'meter', s3: 'uptime', s4: 'pod', s5: 'wingman', s6: 'fullstack' };
export const FULL_ORDER: StageId[] = ['s1', 's2', 's3', 's4', 's5', 's6'];
export const BOOTH_ORDER: StageId[] = ['s1', 's4'];
export type RunPhase = 'stage' | 'clear' | 'debrief' | 'swing' | 'lastcall' | 'complete' | 'done';
const DEBRIEF_BONUS = 5000, DEBRIEF_COMEBACK_BONUS = 2500;
/** Tool calls: the first comes this many seconds into a stage, then at least CALL_GAP_S of play between calls. */
export const FIRST_CALL_S = 5, CALL_GAP_S = 8;
/** A tip pauses play the first time it shows: fire moves on after TIP_MIN_S; play resumes by itself after TIP_AUTO_S. */
export const TIP_MIN_S = 1.5, TIP_AUTO_S = 6;
/** Seconds each end-report page stays up before it moves on by itself (fire moves on sooner). */
export const REPORT_PAGE_S = 40;
const PRODUCTS = content.products as Record<string, Product>;

/**
 * One play session. Booth Run: Stage 1 (Wingman kit) -> Debrief -> camera swing ->
 * short Stage 4 (Pod kit) -> run complete. Owns cards, tips, Debrief, the cinematic
 * director and HUD binding.
 */
export class Run {
  stage: Stage;
  phase: RunPhase = 'stage';
  readonly cards: Cards;
  readonly debrief: Debrief;
  readonly toolCall: ToolCall;
  /** The learning side of the run (tool calls, comebacks, report). Off in attract demos. */
  readonly coach: Coach | null;
  readonly director = new Director();
  private toolGap = 0;
  private tipQueue: TipKey[] = []; private tipHold = -1;
  private lastCallDone = false; endKind: EndKind | null = null;
  private tipsShown = new Set<string>();
  hiScore = 0;
  /** Called when the active world (scene/camera) changes, so the renderer can switch views. */
  onView: ((w: World) => void) | null = null;
  /** Called when the run is over (Phase 4 adds name entry here). */
  onComplete: ((results: RunResult[]) => void) | null = null;
  private gameOver = false;
  private warned = false;
  private medals = 0;
  /** Medals per cleared stage (shown on the clear card and the final card). */
  readonly medalLog: { id: StageId; m: StageMedals }[] = [];
  private kitsUsed = new Set<KitId>();
  private order: StageId[];
  private idx = 0;
  private next: Stage | null = null;
  private bossIntroDone = new WeakSet<object>();
  private bossSeenT = 0;
  private readonly rnd: () => number;
  private flash: HTMLElement;

  constructor(private envMap: THREE.Texture, private input: Input, private hud: Hud, public difficulty: Difficulty = 'booth', readonly mode: RunMode = 'booth', readonly demo = false,
    coach = !demo, seed = Date.now() % 100000) {
    this.order = mode === 'full' ? FULL_ORDER : BOOTH_ORDER;
    this.rnd = makeRng(seed);
    this.coach = coach && !demo ? new Coach(content.threats as unknown as Threat[], mode, this.rnd) : null;
    this.cards = new Cards(hud.frame);
    this.debrief = new Debrief(hud.root);
    this.toolCall = new ToolCall(hud.root, PRODUCTS);
    this.flash = el('div', 'hud-flash', undefined, hud.root);
    this.stage = this.makeStage('s1');
    this.director.onDone = (k) => this.cineDone(k);
  }
  get world(): World { return this.stage.world; }
  get kitId(): KitId { return KIT_OF[this.stage.id as StageId]; }
  get stageOrder(): readonly StageId[] { return this.order; }

  private makeStage(id: StageId): Stage {
    const e = this.envMap, i = this.input;
    const s: Stage = id === 's1' ? new Stage1(e, i) : id === 's2' ? new Stage2(e, i) : id === 's3' ? new Stage3(e, i)
      : id === 's4' ? new Stage4(e, i, this.mode !== 'full') : id === 's5' ? new Stage5(e, i) : new Stage6(e, i);
    const w = s.world;
    w.difficulty = this.difficulty;
    w.sfx = (n) => sfx.play(n);
    const kit = KIT_OF[id];
    for (const p of w.pilots) {
      p.kit = kit === 'wingman' ? new WingmanKit(w, p.id) : kit === 'meter' ? new MeterKit(w, p.id) : kit === 'uptime' ? new UptimeKit(w, p.id)
        : kit === 'pod' ? new PodKit(w, p.id) : new FullStackKit(w, p.id);
    }
    return s;
  }

  start(players: 1 | 2) {
    const w = this.world;
    w.resetPilot(w.pilots[0], true);
    if (players === 2) w.join(1);
    this.enterStage();
  }

  private enterStage() {
    const id = this.stage.id as StageId, st = content.stages[id] as { no: string; name: string; label?: string }, kit = this.kitId;
    this.hud.setKit(kit, content.kits[kit].controls);
    this.hud.setStage(st.no, st.name);
    this.hud.setStageLabel(st.label ?? `${st.no} | ${st.name}`);
    this.phase = 'stage'; this.kitsUsed.add(kit); this.world.resetStats();
    this.coach?.enterStage(id); this.toolGap = 0;
    music.play(id as TrackId, 'intro');
    if (this.demo) { this.cards.clear(); this.stage.begin(this.world); return; }
    this.cards.play([this.introCard(id), this.kitCard(kit)]);
  }

  joinP2() { this.world.join(1); }

  introCard(id: StageId): CardSpec {
    const st = content.stages[id] as { no: string; name: string; intro: { problem: string; tool: string }; objectives: string[] };
    // The tool is not named here: picking it is the player's job in the stage's tool calls.
    return { kind: 'intro', seconds: 7, build: (c) => {
      el('div', 'card-k', st.no, c); el('div', 'card-h', st.name, c);
      const a = el('div', 'card-line', undefined, c); el('b', undefined, content.cards.problem, a); el('span', undefined, st.intro.problem, a);
      el('div', 'card-k card-learn', content.cards.learn, c);
      const ul = el('ul', 'card-objectives', undefined, c); for (const o of st.objectives) el('li', undefined, o, ul);
      el('div', 'card-skip', content.cards.skip, c);
    } };
  }
  kitCard(kit: KitId): CardSpec {
    const k = content.kits[kit];
    return { kind: 'kit', seconds: 5, build: (c) => {
      el('div', 'card-k', content.cards.kit, c); const h = el('div', 'card-h', undefined, c); el('span', 'red', k.name, h);
      const ul = el('ul', undefined, undefined, c); for (const r of k.rules) el('li', undefined, r, ul);
      this.icons(k.icons, c);
      const ctl = el('div', 'card-controls', undefined, c); for (const x of k.controls) el('span', undefined, x, ctl);
      el('div', 'card-skip', k.skip, c);
    } };
  }
  private icons(keys: string[] | undefined, parent: HTMLElement) {
    if (!keys?.length) return;
    const box = el('div', 'card-icons', undefined, parent);
    for (const k of keys) { const src = brandIcon(k); if (!src) continue; const im = el('img', undefined, undefined, box); im.src = src; im.alt = ''; }
  }

  private tip(key: TipKey) {
    if (this.tipsShown.has(key)) return; this.tipsShown.add(key);
    const t = content.techTips[key] as { title: string; body: string; icon?: string };
    // With coaching on, a tip pauses play the first time it shows (queued; shown when nothing else holds the screen).
    if (this.coach) { this.tipQueue.push(key); return; }
    this.hud.showTip(t.title, t.body, 3.2, brandIcon(t.icon)); sfx.play('tip');
  }
  /** Show the next queued tip with play paused. */
  private holdTip() {
    const key = this.tipQueue.shift()!; const t = content.techTips[key] as { title: string; body: string; icon?: string };
    this.hud.showTip(t.title, t.body, 1e9, brandIcon(t.icon)); this.hud.setTipHold(true); this.tipHold = 0; sfx.play('tip');
  }
  /** Test hook: the tip holding play, if any. */
  get heldTip(): boolean { return this.tipHold >= 0; }

  update(dt: number) {
    const pads = this.input.pads;
    // cinematic moments run on real time; the world may be frozen or slowed
    if (this.director.active) {
      this.director.update(dt);
      if (this.director.active && this.director.freezesGameplay) { this.world.env.update(dt, 0, this.world.time); this.syncHud(dt); return; }
    }
    if (this.toolCall.active) {
      this.toolCall.update(dt, pads);
      this.world.env.update(dt, this.world.scrollSpeed * dt * 0.15, this.world.time);
      this.syncHud(dt); return;
    }
    if (this.phase === 'debrief') {
      this.debrief.update(dt, pads);
      this.world.env.update(dt, this.world.scrollSpeed * dt * 0.4, this.world.time);
      this.syncHud(dt); return;
    }
    if (this.phase === 'lastcall') { this.syncHud(dt); return; }
    if (this.tipHold >= 0) {
      this.tipHold += dt;
      if ((this.tipHold > TIP_MIN_S && (pads[0].aDown || pads[1].aDown)) || this.tipHold > TIP_AUTO_S) { this.tipHold = -1; this.hud.setTipHold(false); this.hud.hideTip(); }
      this.syncHud(dt); return;
    }
    const w = this.world;
    if (this.coach && this.phase === 'stage' && !this.cards.active && !this.director.active) {
      if (this.tipQueue.length) { this.holdTip(); this.syncHud(dt); return; }
      if (this.stage.state === 'run' && !w.boss && w.pilots.some((p) => p.joined && p.alive)) {
        this.toolGap += dt;
        if (this.stage.t >= FIRST_CALL_S && this.toolGap >= CALL_GAP_S) { const n = this.coach.next(); if (n) { this.openToolCall(n.threat, n.comeback); this.syncHud(dt); return; } }
      }
    }
    if (this.cards.active) {
      const done = this.cards.update(dt, pads[0].aDown || pads[1].aDown);
      if (done) this.cardsDone();
    }
    // the final report is up: the run is over, so nothing in the world may move, fire or score behind it
    if (this.phase === 'complete' || this.phase === 'done') {
      w.env.update(dt, w.scrollSpeed * dt * 0.4, w.time);
      this.syncHud(dt); return;
    }
    this.stage.update(w, dt);
    w.update(dt);
    this.handleEvents(w);
    if (this.demo) { for (const p of w.pilots) if (p.joined) { p.lives = Math.max(p.lives, 1); } }
    else if (this.phase === 'stage' && !this.gameOver && w.pilots.every((p) => !p.joined || p.lives < 0)) { this.gameOver = true; this.finishRun('over'); }
    this.watchBoss(w, dt);
    if (this.stage.warning > 0 && !this.warned) { this.warned = true; sfx.play('siren'); }
    if (this.stage.warning <= 0) this.warned = false;
    if (this.stage.state === 'clear' && this.phase === 'stage' && !this.director.active) this.stageClear();
    this.syncHud(dt);
  }

  private cardsDone() {
    if (this.phase === 'stage' && this.stage.state === 'intro') this.stage.begin(this.world);
    else if (this.phase === 'clear') this.afterClear();
    else if (this.phase === 'complete') { this.phase = 'done'; this.onComplete?.(this.results()); }
  }

  private handleEvents(w: World) {
    for (const ev of w.events) {
      if (ev.type === 'pickup') {
        const snd = ({ P: 'pickupP', B: 'pickupB', gold: 'pickupGold', crystal: 'pickupCrystal', bit: 'pickupBit', missile: 'pickupMissile', speed: 'pickupSpeed', capsule: 'pickupCapsule', pow: 'pickupPow', side: 'pickupP' } as const)[ev.kind];
        if (snd && ev.result !== 'launch' && !ev.result.startsWith('buy:')) sfx.play(snd);
        this.pickupTip(ev.kind, ev.result);
      } else if (ev.type === 'beam') this.tip(this.kitId === 'wingman' ? 'wingman.beam' : 'pod.beam');
      else if (ev.type === 'loop') this.tip('uptime.loop');
      else if (ev.type === 'mines') { sfx.play('siren'); this.tip('supply.counterfeit'); }
      else if (ev.type === 'bomb') { sfx.play('bomb'); if (this.kitId === 'uptime') this.tip('uptime.bomb'); }
      else if (ev.type === 'death') sfx.play('hit');
      else if (ev.type === 'explosion') sfx.play(ev.size >= 2.5 ? 'explodeL' : ev.size >= 1.3 ? 'explodeM' : 'explodeS');
      else if (ev.type === 'bossDown' && this.stage.bossRef) {
        this.director.start('bossKill', w, this.stage.bossRef.weakPoint());
      }
    }
    w.events.length = 0;
  }

  private pickupTip(kind: string, result: string) {
    const k = this.kitId;
    if (k === 'wingman') {
      const s5 = this.stage.id === 's5';
      if (kind === 'P') { if (result === 'counterfeit') return; this.tip(s5 ? 'supply.P' : 'wingman.P'); if (s5) this.tip('supply.signed'); }
      else this.tip(kind === 'B' ? 'wingman.B' : 'wingman.gold');
      return;
    }
    if (kind === 'capsule') {
      if (result.startsWith('buy:')) this.tip(`meter.${result.slice(4)}` as TipKey);
      else this.tip(k === 'fullstack' ? 'fullstack.capsule' : this.difficulty === 'booth' ? 'meter.capsuleAuto' : 'meter.capsule');
      return;
    }
    if (k === 'uptime') {
      if (kind === 'pow') this.tip(result === 'pow' ? 'uptime.pow' : result === 'tank' ? 'uptime.tank' : result === 'extend' ? 'uptime.pow' : `uptime.${result}` as TipKey);
      else if (kind === 'side') this.tip('uptime.side');
      return;
    }
    if (k === 'meter') return;
    this.podTip(kind, result);
  }
  private podTip(kind: string, result: string) {
    if (kind === 'crystal') {
      if (result === 'launch') { this.tip('pod.launch'); return; }
      const [what, color] = result.split(':');
      const lvl = (this.world.pilots.find((p) => (p.kit as PodKit | null)?.rules)?.kit as PodKit | undefined)?.rules.level ?? 1;
      if (what === 'summon') this.tip('pod.1');
      else if (what === 'level') this.tip(lvl >= 3 ? 'pod.3' : 'pod.2');
      if (color && lvl >= 2) this.tip(`pod.${color}` as TipKey);
    } else if (kind === 'bit') this.tip('pod.bit');
    else if (kind === 'missile') this.tip('pod.missile');
    else if (kind === 'speed') this.tip('pod.speed');
  }

  /** Boss intro push-in once the boss has slid into place. */
  private watchBoss(w: World, dt: number) {
    const b = this.stage.bossRef;
    if (!b || b.done) { this.bossSeenT = 0; return; }
    if (this.bossSeenT === 0) music.setSection('boss');
    this.bossSeenT += dt;
    if (this.bossSeenT > 3.1 && !this.bossIntroDone.has(b)) {
      this.bossIntroDone.add(b);
      const p = w.nearestPilot(0, 0) ?? w.pilots[0];
      this.director.start('bossIntro', w, b.centre ? b.centre() : b.weakPoint(), { x: p.x, y: p.y });
    }
  }

  private stageClear() {
    this.phase = 'clear';
    const w = this.world, id = this.stage.id as StageId;
    const m = medalsFor(id, this.stage.t, w.stats);
    this.medalLog.push({ id, m });
    const golds = m.list.filter((x) => x.medal === 'gold').length;
    this.medals += golds;
    if (golds > 0) sfx.play('medal');
    music.setSection('loop');
    const C = content.cards;
    this.cards.play([{ kind: 'clear', seconds: 4, build: (c) => {
      el('div', 'card-h', C.stageClear, c);
      el('div', 'card-k', `${C.medalNames.gold} x ${w.stats.gold}`, c);
      const row = el('div', 'card-medals', undefined, c);
      for (const x of m.list) { const b = el('div', 'medal ' + x.medal, undefined, row); el('b', undefined, C.medalNames[x.kind], b); el('span', undefined, x.medal === 'gold' ? C.medalGold : x.medal === 'silver' ? C.medalSilver : C.medalNone, b); }
      if (this.coach?.tools.size) { const t = this.coach.toolStats; el('div', 'card-sub', `${C.toolCalls}: ${t.first} / ${t.met}`, c); }
    } }]);
    // build the next stage while the player reads the card
    if (this.idx + 1 < this.order.length && !this.next) this.next = this.makeStage(this.order[this.idx + 1]);
  }

  private afterClear() {
    const id = this.stage.id as StageId;
    const pool = content.debrief as Record<string, DebriefQuestion[]>;
    if (this.demo) { this.toNextStage(); return; }
    let items: QuizItem[] = [];
    if (this.coach) {
      // Full Run: one question per stage. Booth Run: one after Stage 1, two after Stage 4 (one of them on Red Hat AI,
      // which the booth stages don't fly). Missed questions come back first.
      const extra: StageId[] = this.mode === 'booth' && id === 's4' ? ['s6'] : [];
      items = this.coach.quizFor(id, pool, 1, extra);
    } else if (pool[id]?.length && (this.mode === 'full' || id === 's1')) {
      const i = Math.floor(this.rnd() * pool[id].length); items = [{ id: `${id}:${i}`, q: pool[id][i] }];
    }
    if (items.length) { this.runQuiz(items, () => this.toNextStage()); return; }
    this.toNextStage();
  }

  /** Ask Debrief questions one after another, then call `then`. */
  private runQuiz(items: QuizItem[], then: () => void, lastCall = false) {
    this.phase = 'debrief';
    const u = content.debriefUi;
    const step = () => {
      const it = items.shift(); if (!it) { then(); return; }
      const again = !!this.coach?.quiz.has(it.id);
      this.debrief.comebackNote = this.coach && !again ? u.back : '';
      this.debrief.onDone = (r) => {
        sfx.play(r.correct ? 'debriefOk' : 'debriefNo');
        this.coach?.answerQuiz(it, r.choice);
        if (r.correct) { const p = this.world.pilots[r.pilot]?.joined ? this.world.pilots[r.pilot] : this.world.pilots[0]; p.score += again ? DEBRIEF_COMEBACK_BONUS : DEBRIEF_BONUS; }
        step();
      };
      this.debrief.show(it.q, this.rnd, again ? (lastCall ? u.lastCall : u.secondTry) : undefined);
    };
    step();
  }

  /** Open a tool call: play freezes until the player has picked and read the result. */
  private openToolCall(threat: Threat, comeback: boolean, lastCall = false, after?: () => void) {
    this.toolGap = 0;
    const u = content.toolCall;
    this.toolCall.judge = (key, pilot) => {
      const r = this.coach!.pickTool(threat, key);
      const w = this.world, p = w.pilots[pilot]?.joined ? w.pilots[pilot] : w.pilots[0];
      p.score += r.bonus;
      if (r.correct) return { correct: true, head: `${u.right}  ${u.rightBonus.replace('{n}', r.bonus.toLocaleString('en-US'))}`, lines: [threat.why] };
      const right = PRODUCTS[threat.tools[0]]?.name ?? threat.tools[0];
      return { correct: false, head: u.wrong, lines: [threat.wrong[key] ?? '', u.rightIs.replace('{tool}', right).replace('{why}', threat.why), r.willReturn ? u.back : u.noBack].filter(Boolean) };
    };
    this.toolCall.onDone = (r, ok) => {
      sfx.play(ok ? 'debriefOk' : 'debriefNo');
      if (!lastCall) this.toolStrike(ok, r.pilot);
      after?.();
    };
    this.toolCall.show(threat, comeback, this.rnd, lastCall);
    sfx.play('siren');
  }
  /** The right tool is strong: it clears the wave and powers you up. The wrong one does nothing to the threat. */
  private toolStrike(ok: boolean, pilot: number) {
    const w = this.world, p = w.pilots[pilot]?.joined && w.pilots[pilot].alive ? w.pilots[pilot] : w.pilots[0];
    if (!ok) { this.flash.classList.remove('on', 'breach'); void this.flash.offsetWidth; this.flash.classList.add('on', 'breach'); sfx.play('hit'); return; }
    if (!p.alive) return;
    w.bomb(p, false); sfx.play('bomb');
    const k = this.kitId;
    const kind = k === 'wingman' ? 'P' : k === 'meter' ? 'capsule' : k === 'uptime' ? 'pow' : 'crystal';
    p.kit?.onPickup(p, kind, w, Math.floor(this.rnd() * 3));
  }

  private toNextStage() {
    if (this.idx + 1 >= this.order.length) { this.finishRun('done'); return; }
    this.phase = 'swing';
    const w = this.world, p = w.pilots[0];
    w.clearAll();
    this.director.start('swingOut', w, undefined, { x: p.x, y: p.y });
  }

  private cineDone(k: string) {
    if (k === 'swingOut') {
      const prev = this.stage, nxt = this.next ?? this.makeStage(this.order[this.idx + 1]);
      this.next = null; this.idx++;
      // carry players over
      for (const p of prev.world.pilots) {
        const q = nxt.world.pilots[p.id]; q.score = p.score; q.lives = p.lives;
        if (p.joined) {
          if (p.id === 1) nxt.world.join(1); else nxt.world.resetPilot(q, true);
          if (p.lives < 0) { q.alive = false; q.root.visible = false; } // eliminated in co-op: stays out in the next stage too
        }
      }
      this.stage = nxt;
      prev.world.clearAll(); disposeTree(prev.world.scene, this.envMap);
      nxt.world.resize(innerWidth, innerHeight);
      this.onView?.(nxt.world);
      this.hud.applyLayout(nxt.world.orientation, nxt.world.layout);
      this.flash.classList.remove('on'); void this.flash.offsetWidth; this.flash.classList.add('on');
      const p0 = nxt.world.pilots[0];
      this.director.start('swingIn', nxt.world, undefined, { x: p0.x, y: p0.y });
    } else if (k === 'swingIn') {
      this.enterStage();
    }
  }

  /** Test/attract hook: switch straight to a stage (no swing, no Debrief). */
  jumpTo(id: StageId) {
    if (this.stage.id === id) return;
    const i = Math.max(0, this.order.indexOf(id));
    const prev = this.stage; const nxt = this.makeStage(id);
    for (const p of prev.world.pilots) {
      const q = nxt.world.pilots[p.id]; q.score = p.score; q.lives = p.lives;
      if (p.joined) { if (p.id === 1) nxt.world.join(1); else nxt.world.resetPilot(q, true); if (p.lives < 0) { q.alive = false; q.root.visible = false; } }
    }
    prev.world.clearAll(); disposeTree(prev.world.scene, this.envMap); this.cards.clear(); this.director.kind = 'none';
    if (this.next) disposeTree(this.next.world.scene, this.envMap);
    this.stage = nxt; this.idx = i; this.next = null;
    nxt.world.resize(innerWidth, innerHeight); this.onView?.(nxt.world); this.hud.applyLayout(nxt.world.orientation, nxt.world.layout);
    this.enterStage();
  }
  /** Remove this run's DOM (cards, Debrief, flash) and free its stages' GPU memory. */
  dispose() {
    disposeTree(this.stage.world.scene, this.envMap); if (this.next && this.next !== this.stage) disposeTree(this.next.world.scene, this.envMap);
    sfx.chargeLevel(0); this.cards.root.remove(); this.debrief.root.remove(); this.toolCall.dispose(); this.flash.remove(); this.hud.setTipHold(false); this.hud.hideTip(); this.hud.setCinematic(false); this.hud.setBoss(null); }

  /** The player ended the run from the pause screen: straight to the report (no Last call). */
  quit() {
    if (this.phase === 'complete' || this.phase === 'done' || this.phase === 'lastcall') return;
    this.toolCall.dispose(); this.debrief.root.hidden = true; this.cards.clear(); this.director.kind = 'none';
    this.tipQueue.length = 0; this.tipHold = -1; this.hud.setTipHold(false); this.hud.hideTip();
    this.gameOver = true; this.finishRun('quit');
  }

  /** Stage number (1-6) of the current stage. */
  get stageNo() { return Number(this.stage.id.slice(1)); }
  results(): RunResult[] {
    const kits: Record<string, number> = {}; for (const k of this.kitsUsed) kits[k] = 1; kits[this.kitId] = 1;
    return this.world.pilots.filter((p) => p.joined).map((p) => ({ pilot: p.id, score: p.score, stage: this.stageNo, medals: this.medals, kits, gameOver: this.gameOver }));
  }

  /**
   * End of the run (win, game over or quit). Before the report, the Last call gives every miss that
   * has not had its second try one more go, so what was missed comes back before the run ends.
   */
  private finishRun(kind: EndKind) {
    this.endKind = kind;
    this.world.clearAll();
    if (this.coach && kind !== 'quit' && !this.lastCallDone) {
      this.lastCallDone = true;
      const tools = this.coach.pendingTools, qs = this.coach.pendingQuiz;
      if (tools.length || qs.length) {
        this.phase = 'lastcall';
        const nextTool = () => {
          const t = tools.shift();
          if (t) { this.openToolCall(t, true, true, nextTool); return; }
          if (qs.length) this.runQuiz(qs, () => this.showReport(kind), true); else this.showReport(kind);
        };
        nextTool(); return;
      }
    }
    this.showReport(kind);
  }
  private showReport(kind: EndKind) {
    this.phase = 'complete'; music.play('names', 'loop'); sfx.play('tally');
    this.world.clearAll();
    const ps = this.world.pilots.filter((p) => p.joined).map((p) => ({ name: p.id === 0 ? content.hud.p1Name : content.hud.p2Name, score: p.score }));
    let g = 0, sv = 0; for (const { m } of this.medalLog) for (const v of m.list) { if (v.medal === 'gold') g++; else if (v.medal === 'silver') sv++; }
    const medals = this.medalLog.length ? `${content.cards.medalGold} ${g}   ${content.cards.medalSilver} ${sv}   / ${this.medalLog.length * 3}` : '';
    const pages = buildReport({ kind, mode: this.mode, coach: this.coach, pilots: ps, medals, products: PRODUCTS });
    this.cards.play(pages.map((build) => ({ kind: 'report' as const, seconds: REPORT_PAGE_S, build })));
  }

  private syncHud(dt: number) {
    const w = this.world, h = this.hud;
    const p1 = w.pilots[0], p2 = w.pilots[1];
    const s2 = p2.joined ? p2.score : null;
    this.hiScore = Math.max(this.hiScore, p1.score, s2 ?? 0);
    h.setScores(p1.score, s2, this.hiScore, p2.joined ? this.statusOf(p2) : '');
    const kid = this.kitId;
    if (kid === 'meter') {
      const k = p1.kit as MeterKit, r = k.rules;
      h.updateMeter(this.meterData(r, p1.lives));
    } else if (kid === 'uptime') {
      const k = p1.kit as UptimeKit, r = k.rules;
      h.updateUptime({ uptime: r.uptime, weapon: r.weapon, timer: r.timer, power: r.power, sides: r.sideCount, loops: r.loops, lives: p1.lives, canBomb: r.canBomb(), looping: k.loopT > 0 });
    } else if (kid === 'wingman') {
      const k = p1.kit as WingmanKit;
      const r = k.rules, beam = w.beams[0].active;
      h.updateWingman({ shot: r.shot, helpers: r.helpers, charge: beam ? 1 : r.charge, bombs: r.bombs, lives: p1.lives, gold: r.gold,
        state: beam ? 'firing' : !r.canCharge() ? 'nohelper' : r.beamReady() ? 'ready' : k.charging ? 'charging' : 'idle' });
      sfx.chargeLevel(k.charging && !beam && !this.demo ? r.charge : 0);
    } else {
      const k = p1.kit as PodKit, r = k.rules, beam = w.beams[0].active;
      if (kid === 'fullstack') h.updateMeter(this.meterData((k as FullStackKit).meter, p1.lives, true), true);
      h.updatePod({ level: r.level, crystal: r.crystal, bits: r.bits, missile: r.missile, speed: r.speed, lives: p1.lives,
        charge: beam ? 1 : r.charge, state: beam ? 'firing' : r.charge >= 1 ? 'full' : k.charging ? 'charging' : 'idle' });
      sfx.chargeLevel(k.charging && !beam && !this.demo ? r.charge : 0);
    }
    const b = w.boss;
    h.setBoss(b && !b.done ? b.name : null, b ? b.hp() / Math.max(1, b.maxHp()) : 0, b?.message ?? '');
    const warnText = (content.stages[this.stage.id as StageId] as { warning: string }).warning;
    h.setWarning(this.stage.warning > 0, warnText);
    h.setCinematic(this.director.active && (this.director.kind === 'bossIntro' || this.director.kind === 'bossKill' || this.phase === 'swing'));
    h.tick(dt);
  }
  private meterData(r: MeterKit['rules'], lives: number, fullstack = false) {
    const levels = {} as Record<Slot, number>, maxed = {} as Record<Slot, boolean>;
    for (const s of r.slots) { levels[s] = r.level(s); maxed[s] = !r.canBuy(s) && s !== 'ripple' && s !== 'laser'; }
    const auto = fullstack || this.difficulty === 'booth';
    return { slots: r.slots, cursor: r.cursor, levels, maxed, shield: r.shield, lives, auto, target: auto ? r.autoTarget() : null };
  }
  private statusOf(p: Pilot) {
    const s = content.kits[this.kitId].hud.p2Status, w = this.world;
    if (!p.alive) return s.down; if (w.beams[p.id].active) return s.firing;
    if ((p.kit as { charging?: boolean }).charging) return s.charging; return s.idle;
  }
}
