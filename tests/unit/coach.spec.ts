import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { Coach, FULL_PER_STAGE, type Question, type Threat } from '../../src/game/coach';
import { makeRng } from '../../src/core/rng';

const content = JSON.parse(readFileSync('src/content/content.json', 'utf8'));
const THREATS = content.threats as unknown as Threat[];
const PRODUCTS = content.products as Record<string, { name: string; line: string; docs: string }>;
const POOL = content.debrief as Record<string, Question[]>;

test.describe('threat content', () => {
  test('every threat has three distinct known tools, a why, and a why for each wrong tool', () => {
    for (const t of THREATS) {
      expect(t.tools.length, t.id).toBe(3);
      expect(new Set(t.tools).size, t.id).toBe(3);
      for (const k of t.tools) expect(PRODUCTS[k], `${t.id} ${k}`).toBeTruthy();
      for (const k of t.tools.slice(1)) expect(t.wrong[k], `${t.id} wrong ${k}`).toBeTruthy();
      expect(t.why.length).toBeGreaterThan(20);
      // the threat states the problem, never the answer's name
      expect(t.threat.toLowerCase(), t.id).not.toContain(PRODUCTS[t.tools[0]].name.toLowerCase());
    }
  });
  test('every product has a docs path with no URL scheme', () => {
    for (const [k, p] of Object.entries(PRODUCTS)) { expect(p.docs, k).toMatch(/^docs\.redhat\.com\/en\/documentation\//); expect(p.line.length, k).toBeGreaterThan(10); }
  });
  test('Booth Run asks three tool calls in Stage 1 and three in Stage 4, beyond those two stages\' own products', () => {
    const b1 = THREATS.filter((t) => t.booth === 's1'), b4 = THREATS.filter((t) => t.booth === 's4');
    expect(b1.length).toBe(3); expect(b4.length).toBe(3);
    expect(new Set([...b1, ...b4].map((t) => t.stage)).size).toBeGreaterThan(2);
  });
  test('every Full Run stage has enough threats for its tool calls, and three Debrief questions with four distinct choices', () => {
    for (const s of ['s1', 's2', 's3', 's4', 's5', 's6']) {
      expect(THREATS.filter((t) => t.stage === s).length, s).toBeGreaterThanOrEqual(FULL_PER_STAGE);
      expect(POOL[s].length, s).toBe(3);
      for (const q of POOL[s]) { expect(new Set(q.choices).size).toBe(4); expect(q.choices[q.answer]).toBeTruthy(); }
    }
  });
  test('no Debrief question asks about the game\'s own labels', () => {
    for (const qs of Object.values(POOL)) for (const q of qs) expect(q.q).not.toMatch(/your Playbook Strike|your helpers|The Shotgun|ran your/i);
  });
});

test.describe('coach: tool calls and comebacks', () => {
  test('a missed threat comes back once, before the stage\'s next fresh threat', () => {
    const c = new Coach(THREATS, 'booth', makeRng(1));
    c.enterStage('s1');
    const first = c.next()!; expect(first.comeback).toBe(false);
    const r = c.pickTool(first.threat, first.threat.tools[1]);
    expect(r).toMatchObject({ correct: false, willReturn: true, bonus: 0 });
    expect(c.pendingTools.map((t) => t.id)).toEqual([first.threat.id]);
    const again = c.next()!; expect(again.threat.id).toBe(first.threat.id); expect(again.comeback).toBe(true);
    const r2 = c.pickTool(again.threat, again.threat.tools[0]);
    expect(r2).toMatchObject({ correct: true, comeback: true, willReturn: false });
    expect(c.pendingTools).toEqual([]);
    expect(c.next()!.threat.id).not.toBe(first.threat.id);
    expect(c.misses.tools.map((m) => m.threat.id)).toEqual([first.threat.id]); // still on the report: it was missed once
  });
  test('a miss in Stage 1 comes back in Stage 4', () => {
    const c = new Coach(THREATS, 'booth', makeRng(2));
    c.enterStage('s1');
    const t = c.next()!.threat; c.pickTool(t, t.tools[2]);
    c.enterStage('s4');
    expect(c.next()).toMatchObject({ comeback: true, threat: { id: t.id } });
  });
  test('a second miss stays a miss and is not asked a third time', () => {
    const c = new Coach(THREATS, 'booth', makeRng(3));
    c.enterStage('s1'); const t = c.next()!.threat;
    c.pickTool(t, t.tools[1]); c.pickTool(t, t.tools[2]);
    expect(c.pendingTools).toEqual([]); expect(c.secured).toBe(false);
  });
  test('Full Run asks two of each stage\'s three threats', () => {
    const c = new Coach(THREATS, 'full', makeRng(4));
    for (const s of ['s1', 's2', 's3', 's4', 's5', 's6'] as const) expect(c.baseFor(s).length).toBe(FULL_PER_STAGE);
  });
  test('Debrief misses come back first at the next Debrief', () => {
    const c = new Coach(THREATS, 'booth', makeRng(5));
    const [q] = c.quizFor('s1', POOL, 1); c.answerQuiz(q, (q.q.answer + 1) % 4);
    const next = c.quizFor('s4', POOL, 1, ['s6']);
    expect(next[0].id).toBe(q.id); expect(next.length).toBe(3);
  });
});

/**
 * Standard 6: following on-screen prompts alone does not win. A bot that confirms whatever is
 * highlighted (the game highlights a random option), or always takes the first option, or picks
 * the option whose name it has seen on the HUD and pick-up labels, does not secure the mission.
 * Only knowing which tool fits the threat does.
 */
// product names the Booth stages print on the HUD and pick-up labels (Wingman and Pod kits)
const HUD_SEEN = new Set(['edge-manager', 'ansible', 'lightspeed', 'operator', 'mesh']);
function play(seed: number, pickTool: (t: Threat, opts: string[], rnd: () => number) => string, pickQuiz: (q: Question, rnd: () => number) => number) {
  const rnd = makeRng(seed), c = new Coach(THREATS, 'booth', rnd);
  for (const s of ['s1', 's4'] as const) {
    c.enterStage(s);
    for (let n = c.next(); n; n = c.next()) { const opts = n.threat.tools.slice().sort(() => rnd() - 0.5); c.pickTool(n.threat, pickTool(n.threat, opts, rnd)); }
    for (const q of c.quizFor(s, POOL, 1, s === 's4' ? ['s6'] : [])) c.answerQuiz(q, pickQuiz(q.q, rnd));
  }
  for (const t of c.pendingTools) c.pickTool(t, pickTool(t, t.tools.slice().sort(() => rnd() - 0.5), rnd)); // Last call
  for (const q of c.pendingQuiz) c.answerQuiz(q, pickQuiz(q.q, rnd));
  return c;
}
test.describe('standard 6: only understanding wins', () => {
  const SEEDS = Array.from({ length: 40 }, (_, i) => 1000 + i * 37);
  test('a player who knows the tools secures the mission', () => {
    for (const s of SEEDS) expect(play(s, (t) => t.tools[0], (q) => q.answer).secured).toBe(true);
  });
  test('confirming the highlighted (random) option never secures it', () => {
    for (const s of SEEDS) expect(play(s, (_t, o, r) => o[Math.floor(r() * o.length)], (q, r) => Math.floor(r() * q.choices.length)).secured, `seed ${s}`).toBe(false);
  });
  test('always taking the first option never secures it', () => {
    for (const s of SEEDS) expect(play(s, (_t, o) => o[0], () => 1).secured).toBe(false);
  });
  test('picking the name seen on the HUD or pick-up labels does not secure it', () => {
    const labelBot = (t: Threat, o: string[]) => o.find((k) => HUD_SEEN.has(k)) ?? o[0];
    for (const s of SEEDS) expect(play(s, labelBot, (q) => q.answer).secured).toBe(false);
    // and it gets at least one Booth threat wrong every time: some right tools never appear on the HUD
    const booth = THREATS.filter((t) => t.booth);
    expect(booth.some((t) => !HUD_SEEN.has(t.tools[0]) && t.tools.slice(1).some((k) => HUD_SEEN.has(k)))).toBe(true);
  });
});
