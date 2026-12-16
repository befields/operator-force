import content from '../content/content.json';
import type { RunMode, Tables } from '../data/scores';
import { el } from './dom';

/** Full-screen high score table for one mode; `highlight` marks the new entry. */
export function buildScores(parent: HTMLElement, tables: Tables, mode: RunMode, highlight: number, memoryOnly: boolean): HTMLElement {
  const t = content.scores;
  const root = el('div', 'overlay scores', undefined, parent);
  const card = el('div', 'panel wide', undefined, root);
  const head = el('div', 'panel-head', undefined, card);
  el('div', 'panel-k', mode === 'booth' ? t.booth : t.full, head);
  el('div', 'panel-title', t.title, head);
  const rows = tables[mode];
  if (!rows.length) el('div', 'sc-empty', t.empty, card);
  else {
    const tab = el('div', 'sc-table', undefined, card);
    const hr = el('div', 'sc-row sc-h', undefined, tab);
    for (const h of [t.rank, t.name, t.score, t.stage, t.date]) el('span', undefined, h, hr);
    rows.slice(0, 10).forEach((r, i) => {
      const row = el('div', 'sc-row' + (i === highlight ? ' hl' : '') + (i < 3 ? ' top' : ''), undefined, tab);
      el('span', 'sc-rank', String(i + 1).padStart(2, '0'), row);
      el('span', 'sc-name', r.name, row);
      el('span', 'sc-score', r.score.toLocaleString('en-US'), row);
      el('span', 'sc-stage', String(r.stage), row);
      el('span', 'sc-date', r.date, row);
    });
    if (highlight >= 10) { // a new entry ranked 11-20 still gets shown
      const r = rows[highlight]; const row = el('div', 'sc-row hl', undefined, tab);
      for (const v of [String(highlight + 1).padStart(2, '0'), r.name, r.score.toLocaleString('en-US'), String(r.stage), r.date]) el('span', undefined, v, row);
    }
  }
  if (memoryOnly) el('div', 'sc-note', t.memoryOnly, card);
  el('div', 'panel-hint', t.continue, card);
  return root;
}

/** "How to play" card used by attract mode. */
export function buildHowTo(parent: HTMLElement): HTMLElement {
  const t = content.howTo;
  const root = el('div', 'overlay howto', undefined, parent);
  const card = el('div', 'panel wide', undefined, root);
  const head = el('div', 'panel-head', undefined, card);
  el('div', 'panel-title', t.title, head);
  const list = el('div', 'ht-list', undefined, card);
  for (const [k, v] of t.lines) { const r = el('div', 'ht-row', undefined, list); el('b', undefined, k, r); el('span', undefined, v, r); }
  el('div', 'panel-hint', t.footer, card);
  return root;
}
