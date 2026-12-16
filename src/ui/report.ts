import content from '../content/content.json';
import type { Coach, Product } from '../game/coach';
import { el } from './dom';

export type EndKind = 'done' | 'over' | 'quit';
export interface ReportInput { kind: EndKind; mode: 'booth' | 'full'; coach: Coach | null; pilots: { name: string; score: number }[]; medals: string; products: Record<string, Product> }

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/**
 * The teaching end screen, shown on a win, a loss or a quit: what you can now do, every miss with the
 * right answer and why, the products you used with where their docs live, and the next step.
 * Returns one builder per page (the run plays them as cards).
 */
export function buildReport(r: ReportInput): ((c: HTMLElement) => void)[] {
  const R = content.report, C = content.cards, co = r.coach;
  const pages: ((c: HTMLElement) => void)[] = [];
  const title = r.kind === 'over' ? R.gameOver : r.kind === 'quit' ? R.quit : co ? (co.secured ? R.secured : R.open) : r.mode === 'full' ? C.fullComplete : C.runComplete;

  pages.push((c) => {
    c.dataset.page = 'summary';
    el('div', 'card-h', title, c);
    if (co) el('div', 'card-sub report-verdict', co.secured ? R.securedSub : R.openSub, c);
    el('div', 'card-k', C.finalScore, c);
    for (const p of r.pilots) el('div', 'card-score', `${p.name}  ${p.score.toLocaleString('en-US')}`, c);
    if (r.medals) { el('div', 'card-k', C.medals, c); el('div', 'card-sub', r.medals, c); }
    if (co) {
      const t = co.toolStats; if (t.met) el('div', 'card-sub', fill(R.tools, t), c);
      const n = co.quiz.size; if (n) el('div', 'card-sub', fill(R.quiz, { right: [...co.quiz.values()].filter((q) => q.solved).length, n }), c);
    }
    el('div', 'card-k', R.canNow, c);
    const ul = el('ul', 'report-can', undefined, c); for (const l of R.canNowLines) el('li', undefined, l, ul);
  });

  if (co) {
    const m = co.misses;
    if (m.tools.length || m.quiz.length) {
      pages.push((c) => {
        c.dataset.page = 'missed';
        el('div', 'card-h', R.missed, c);
        const list = el('div', 'report-list', undefined, c);
        for (const t of m.tools) {
          const row = el('div', 'report-row miss', undefined, list);
          el('b', undefined, t.threat.short, row);
          const picks = t.picks.map((k) => r.products[k]?.name ?? k).join(', then ');
          el('span', undefined, `${fill(R.youPicked, { pick: picks })} ${fill(R.rightTool, { tool: r.products[t.threat.tools[0]]?.name ?? '' })}`, row);
          el('span', 'report-why', t.threat.why, row);
        }
        for (const q of m.quiz) {
          const row = el('div', 'report-row miss', undefined, list);
          el('b', undefined, q.item.q.q, row);
          const picks = q.picks.map((i) => (i < 0 ? R.timeUp : fill(R.youPicked, { pick: q.item.q.choices[i] }))).join(' ');
          el('span', undefined, `${picks} ${fill(R.rightAnswer, { answer: q.item.q.choices[q.item.q.answer] })}`, row);
          el('span', 'report-why', q.item.q.why, row);
        }
      });
    }
  }

  pages.push((c) => {
    c.dataset.page = 'products';
    el('div', 'card-h', R.used, c);
    const used = co ? co.productsUsed : [];
    const list = el('div', 'report-list', undefined, c);
    if (!used.length) el('div', 'card-sub', R.noneUsed, list);
    for (const key of used) {
      const pr = r.products[key]; if (!pr) continue;
      const solved = co ? [...co.tools.values()].filter((t) => t.threat.tools[0] === key).map((t) => t.threat.short).join('; ') : '';
      const row = el('div', 'report-row', undefined, list);
      el('b', undefined, pr.name, row);
      el('span', undefined, pr.line, row);
      if (solved) el('span', 'report-why', fill(R.solved, { threat: solved }), row);
      el('span', 'report-docs', pr.docs, row);
    }
    el('div', 'card-k', R.nextTitle, c);
    el('div', 'card-sub report-next', R.next, c);
  });

  return pages.map((build, i, all) => (c: HTMLElement) => {
    build(c);
    el('div', 'card-skip', all.length > 1 ? fill(R.pages, { i: i + 1, n: all.length, A: '{A}' }) : C.next, c);
  });
}
