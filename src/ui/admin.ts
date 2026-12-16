import content from '../content/content.json';
import { exportJson, merge, parseImport, IMPORT_MAX_BYTES, emptyTables, type Tables } from '../data/scores';
import { sanitizeSettings, type Settings } from '../data/settings';
import { el } from './dom';
import { KEY_ACTIONS, type KeyAction } from '../core/input';

export interface AdminHost {
  settings: Settings;
  tables: Tables;
  persistent: boolean;
  applySettings(s: Settings): void;
  setTables(t: Tables): void;
  keyFor(p: 0 | 1, act: KeyAction): string;
}
const keyLabel = (code: string) => code.replace(/^Key|^Digit/, '').replace(/^Arrow/, '').replace(/(Left|Right)$/, (m) => ` ${m[0]}`) || '--';

/**
 * Admin menu (Ctrl+Shift+A or 5 logo taps in 3 s). Plain DOM form; every value is
 * re-validated by sanitizeSettings before it is applied or stored.
 */
export class Admin {
  readonly root: HTMLElement;
  private status!: HTMLElement;
  constructor(parent: HTMLElement, private host: AdminHost) {
    this.root = el('div', 'overlay admin', undefined, parent); this.root.hidden = true;
  }
  get active() { return !this.root.hidden; }
  toggle() { if (this.active) this.close(); else this.open(); }
  private stopKeys: (() => void) | null = null;
  close() { this.stopKeys?.(); this.stopKeys = null; this.root.hidden = true; this.root.replaceChildren(); }

  open() {
    const t = content.admin, h = this.host, s = { ...h.settings };
    this.root.replaceChildren(); this.root.hidden = false;
    const card = el('div', 'panel wide admin-card', undefined, this.root);
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', t.title);
    const head = el('div', 'panel-head row', undefined, card);
    el('div', 'panel-title', t.title, head);
    const x = el('button', 'btn ghost', t.close, head); x.type = 'button'; x.addEventListener('click', () => this.close());
    const form = el('div', 'admin-grid', undefined, card);
    const apply = () => { const clean = sanitizeSettings(s); Object.assign(s, clean); h.applySettings(clean); };

    const select = <K extends keyof Settings>(key: K, label: string, opts: Record<string, string>) => {
      const l = el('label', 'adm-row', undefined, form); el('span', undefined, label, l);
      const sel = el('select', undefined, undefined, l);
      for (const [v, txt] of Object.entries(opts)) { const o = el('option', undefined, txt, sel); o.value = v; }
      sel.value = String(s[key]); sel.addEventListener('change', () => { (s as Record<string, unknown>)[key] = sel.value; apply(); });
    };
    const check = (key: keyof Settings, label: string) => {
      const l = el('label', 'adm-row', undefined, form); el('span', undefined, label, l);
      const c = el('input', undefined, undefined, l); c.type = 'checkbox'; c.checked = !!s[key];
      c.addEventListener('change', () => { (s as Record<string, unknown>)[key] = c.checked; apply(); });
    };
    const range = (key: 'idle' | 'volume', label: string, min: number, max: number, step: number) => {
      const l = el('label', 'adm-row', undefined, form); el('span', undefined, label, l);
      const r = el('input', undefined, undefined, l); r.type = 'range'; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(s[key]);
      const v = el('b', 'adm-val', String(s[key]), l);
      r.addEventListener('input', () => { s[key] = Number(r.value); v.textContent = r.value; apply(); });
    };
    select('mode', t.mode, t.modes); select('difficulty', t.difficulty, t.difficulties);
    check('attract', t.attract); range('idle', t.idle, 10, 120, 5);
    check('music', t.music); check('sfx', t.sfx); range('volume', t.volume, 0, 1, 0.05);
    select('quality', t.quality, t.qualities); check('kiosk', t.kiosk); check('reduceFlash', t.reduceFlash); check('colorblind', t.colorblind);

    // remappable keys
    el('div', 'panel-k', t.controls, card);
    const keys = el('div', 'admin-keys', undefined, card);
    const btns: { pl: 'p1' | 'p2'; act: KeyAction; b: HTMLButtonElement }[] = [];
    const refresh = () => { for (const k of btns) k.b.textContent = keyLabel(h.keyFor(k.pl === 'p1' ? 0 : 1, k.act)); };
    let capture: ((e: KeyboardEvent) => void) | null = null;
    const stopCapture = () => { if (capture) removeEventListener('keydown', capture, true); capture = null; refresh(); };
    for (const pl of ['p1', 'p2'] as const) {
      const row = el('div', 'adm-keyrow', undefined, keys); el('b', undefined, t.players[pl], row);
      for (const act of KEY_ACTIONS) {
        if (pl === 'p2' && act === 'start') continue;
        const cell = el('label', 'adm-key', undefined, row); el('span', undefined, t.actions[act], cell);
        const b = el('button', 'btn ghost', '', cell); b.type = 'button'; b.dataset.key = `${pl}.${act}`; btns.push({ pl, act, b });
        b.addEventListener('click', () => {
          stopCapture(); b.textContent = t.pressKey;
          capture = (e: KeyboardEvent) => {
            e.preventDefault(); e.stopImmediatePropagation();
            if (e.code !== 'Escape') {
              const km = { p1: { ...s.keys.p1 }, p2: { ...s.keys.p2 } };
              for (const q of ['p1', 'p2'] as const) for (const k of Object.keys(km[q]) as KeyAction[]) if (km[q][k] === e.code) delete km[q][k];
              km[pl][act] = e.code; s.keys = km; apply();
            }
            stopCapture();
          };
          addEventListener('keydown', capture, true);
        });
      }
    }
    el('div', 'panel-hint', t.keysHint, card);
    const kb = el('button', 'btn', t.resetKeys, el('div', 'admin-actions', undefined, card)); kb.type = 'button';
    kb.addEventListener('click', () => { s.keys = { p1: {}, p2: {} }; apply(); refresh(); });
    refresh();
    this.stopKeys = stopCapture;

    el('div', 'panel-k', t.scores, card);
    const bar = el('div', 'admin-actions', undefined, card);
    const btn = (label: string, fn: () => void, cls = 'btn') => { const b = el('button', cls, label, bar); b.type = 'button'; b.addEventListener('click', fn); return b; };
    btn(t.export, () => this.exportFile());
    const file = el('input', undefined, undefined, bar); file.type = 'file'; file.accept = 'application/json,.json'; file.hidden = true;
    file.addEventListener('change', () => { const f = file.files?.[0]; if (f) this.importFile(f); file.value = ''; });
    btn(t.import, () => file.click());
    const resetWrap = el('div', 'admin-reset', undefined, card);
    el('span', undefined, t.resetPrompt, resetWrap);
    const confirm = el('input', 'adm-confirm', undefined, resetWrap); confirm.type = 'text'; confirm.maxLength = 10; confirm.autocomplete = 'off'; confirm.spellcheck = false;
    const rb = el('button', 'btn danger', t.reset, resetWrap); rb.type = 'button'; rb.disabled = true;
    confirm.addEventListener('input', () => { rb.disabled = confirm.value !== t.resetWord; });
    rb.addEventListener('click', () => { if (confirm.value !== t.resetWord) return; h.setTables(emptyTables()); confirm.value = ''; rb.disabled = true; this.say(t.resetDone); });
    this.status = el('div', 'admin-status', h.persistent ? '' : t.storageOff, card);
    el('div', 'panel-hint', `${t.version} ${content.meta.contentVersion}. ${t.open}.`, card);
  }

  private say(msg: string, err = false) { this.status.textContent = msg; this.status.classList.toggle('err', err); }

  exportFile() {
    const blob = new Blob([exportJson(this.host.tables)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = el('a'); a.href = url; a.download = `operator-force-scores-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /** Validates size before reading, then schema, types, lengths and checksums. */
  importFile(f: File) {
    const errs = content.admin.importErr as Record<string, string>;
    if (f.size > IMPORT_MAX_BYTES) { this.say(errs['too-large'], true); return; }
    f.text().then((text) => {
      try {
        const t = parseImport(text, f.size);
        const n = t.booth.length + t.full.length;
        this.host.setTables(merge(this.host.tables, t));
        this.say(content.admin.importOk.replace('{n}', String(n)));
      } catch (e) { this.say(errs[(e as Error).message] ?? errs['bad-record'], true); }
    }, () => this.say(errs.read, true));
  }
}
