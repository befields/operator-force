/**
 * The learning side of a run, kept free of DOM and Three.js so unit tests can drive it.
 *
 * Tool calls: during a stage a threat arrives (a real problem, in plain words, no product name)
 * and the player picks one of three products. The first entry of `tools` is the right one; the
 * other two are near misses from the same family. A miss comes back once, later in the same run:
 * at the next tool call slot, or at the Last call before the end screen.
 *
 * Debrief questions work the same way: a missed question comes back once, at the next Debrief or
 * at the Last call.
 */
export type StageId = 's1' | 's2' | 's3' | 's4' | 's5' | 's6';
export type RunMode = 'booth' | 'full';

export interface Threat {
  id: string;
  /** stage whose tool calls it belongs to in the Full Run */
  stage: StageId;
  /** Booth Run stage that asks it (Booth plays only stages 1 and 4) */
  booth?: StageId;
  /** the problem, shown on the tool call card */
  threat: string;
  /** short form for the end screen */
  short: string;
  /** product keys; [0] is the right tool */
  tools: string[];
  /** why the right tool fits */
  why: string;
  /** why each wrong tool falls short, by product key */
  wrong: Record<string, string>;
}
export interface Product { name: string; line: string; docs: string }
export interface Question { q: string; choices: string[]; answer: number; why: string; icon?: string }
export interface QuizItem { id: string; q: Question }

export interface ToolRecord { threat: Threat; picks: string[]; first: boolean; solved: boolean; open: boolean }
export interface QuizRecord { item: QuizItem; picks: number[]; first: boolean; solved: boolean; open: boolean }

/** Tool calls per stage in the Full Run (out of the three a stage has). */
export const FULL_PER_STAGE = 2;
/** Score for a right tool on the first try, and on the comeback. */
export const TOOL_BONUS = 3000, TOOL_COMEBACK_BONUS = 1500;

export class Coach {
  readonly tools = new Map<string, ToolRecord>();
  readonly quiz = new Map<string, QuizRecord>();
  /** misses waiting for their second try, oldest first */
  private toolBack: Threat[] = [];
  private quizBack: QuizItem[] = [];
  private queue: Threat[] = [];
  private stageNow: StageId | null = null;

  constructor(private threats: Threat[], readonly mode: RunMode, private rnd: () => number) {}

  /** The base threats a stage asks, in order. */
  baseFor(stage: StageId): Threat[] {
    if (this.mode === 'booth') return this.threats.filter((t) => t.booth === stage);
    const own = this.threats.filter((t) => t.stage === stage).slice();
    for (let i = own.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [own[i], own[j]] = [own[j], own[i]]; }
    return own.slice(0, FULL_PER_STAGE);
  }

  /** Start a stage: its base threats are queued (base threats left over from the last stage are dropped). */
  enterStage(stage: StageId) { this.stageNow = stage; this.queue = this.baseFor(stage).filter((t) => !this.tools.has(t.id)); }

  /** The next tool call for this stage: a comeback first, then the stage's own threats. */
  next(): { threat: Threat; comeback: boolean } | null {
    if (this.toolBack.length) return { threat: this.toolBack[0], comeback: true };
    if (this.queue.length) return { threat: this.queue[0], comeback: false };
    return null;
  }

  /** Record the player's pick for a threat. Returns whether it was right and whether it was the comeback. */
  pickTool(threat: Threat, key: string): { correct: boolean; comeback: boolean; bonus: number; willReturn: boolean } {
    const correct = key === threat.tools[0];
    const rec = this.tools.get(threat.id);
    if (!rec) {
      this.queue = this.queue.filter((t) => t.id !== threat.id);
      this.tools.set(threat.id, { threat, picks: [key], first: correct, solved: correct, open: !correct });
      if (!correct) this.toolBack.push(threat);
      return { correct, comeback: false, bonus: correct ? TOOL_BONUS : 0, willReturn: !correct };
    }
    // the comeback: one more try, then it stays a miss
    this.toolBack = this.toolBack.filter((t) => t.id !== threat.id);
    rec.picks.push(key); rec.solved = correct; rec.open = false;
    return { correct, comeback: true, bonus: correct ? TOOL_COMEBACK_BONUS : 0, willReturn: false };
  }

  /** Record a Debrief answer (choice index into q.choices, -1 for time up). */
  answerQuiz(item: QuizItem, choice: number): { correct: boolean; comeback: boolean; willReturn: boolean } {
    const correct = choice === item.q.answer;
    const rec = this.quiz.get(item.id);
    if (!rec) {
      this.quiz.set(item.id, { item, picks: [choice], first: correct, solved: correct, open: !correct });
      if (!correct) this.quizBack.push(item);
      return { correct, comeback: false, willReturn: !correct };
    }
    this.quizBack = this.quizBack.filter((q) => q.id !== item.id);
    rec.picks.push(choice); rec.solved = correct; rec.open = false;
    return { correct, comeback: true, willReturn: false };
  }

  /** Debrief questions to ask after a stage: missed questions come back first. */
  quizFor(stage: StageId, pool: Record<string, Question[]>, n: number, extraPools: StageId[] = []): QuizItem[] {
    const out: QuizItem[] = [...this.quizBack];
    const pick = (s: StageId) => {
      const qs = pool[s] ?? []; const fresh = qs.map((q, i) => ({ id: `${s}:${i}`, q })).filter((x) => !this.quiz.has(x.id) && !out.some((o) => o.id === x.id));
      if (fresh.length) out.push(fresh[Math.floor(this.rnd() * fresh.length)]);
    };
    for (let i = 0; i < n; i++) pick(stage);
    for (const s of extraPools) pick(s);
    return out;
  }

  /** Everything still waiting for its second try (asked at the Last call). */
  get pendingTools(): Threat[] { return this.toolBack.slice(); }
  get pendingQuiz(): QuizItem[] { return this.quizBack.slice(); }
  get stage() { return this.stageNow; }

  /** Mission secured: every threat met was solved and every Debrief question was answered right, first try or comeback. */
  get secured(): boolean {
    if (!this.tools.size) return false;
    for (const r of this.tools.values()) if (!r.solved) return false;
    for (const r of this.quiz.values()) if (!r.solved) return false;
    return true;
  }
  get toolStats() { let first = 0, solved = 0; for (const r of this.tools.values()) { if (r.first) first++; if (r.solved) solved++; } return { met: this.tools.size, first, solved }; }
  /** Misses for the end screen: every tool call or question the player got wrong at least once. */
  get misses() {
    return {
      tools: [...this.tools.values()].filter((r) => !r.first),
      quiz: [...this.quiz.values()].filter((r) => !r.first),
    };
  }
  /** The right tools of every threat met, in the order they were met, without repeats. */
  get productsUsed(): string[] { const out: string[] = []; for (const r of this.tools.values()) if (!out.includes(r.threat.tools[0])) out.push(r.threat.tools[0]); return out; }
}

/** Shuffle the three tools for display. */
export function shuffled<T>(xs: T[], rnd: () => number): T[] {
  const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a;
}
