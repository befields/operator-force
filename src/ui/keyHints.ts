import type { Input } from '../core/input';

/** Short display name for a KeyboardEvent.code. */
export function keyName(code: string): string {
  const named: Record<string, string> = { Space: 'Space', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', AltRight: 'R-Alt', Escape: 'Esc', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab' };
  if (Object.prototype.hasOwnProperty.call(named, code)) return named[code];
  return code.replace(/^Key|^Digit/, '').replace(/^Arrow/, '').replace(/^Numpad/, 'Num ');
}

/** Replace {A}/{B} in one string: "A" / "B" on gamepad or touch, "A [Space]" on keyboard. */
export function formatButtons(text: string, keyboard: boolean, keyA: string, keyB: string, keyC = ''): string {
  const bare = text.replace(/\{[ABC]\}/g, '');
  const caps = bare === bare.toUpperCase() && /[A-Z]/.test(bare);
  const lab = (btn: 'A' | 'B' | 'C', code: string) => { if (!keyboard || !code) return btn; const n = keyName(code); if (n.toUpperCase() === btn) return btn; return `${btn} [${caps ? n.toUpperCase() : n}]`; };
  return text.replace(/\{A\}/g, () => lab('A', keyA)).replace(/\{B\}/g, () => lab('B', keyB)).replace(/\{C\}/g, () => lab('C', keyC));
}

/**
 * Button prompts in content.json say {A} and {B}. This watches the UI layer and rewrites
 * every text node that holds a token, and relabels them all when the player switches
 * device or remaps keys. Text only (node.data), never markup.
 */
export function installKeyHints(root: HTMLElement, input: Input) {
  const orig = new WeakMap<Text, string>(); const shown = new WeakMap<Text, string>();
  let refs: WeakRef<Text>[] = [];
  const fmt = (s: string) => formatButtons(s, input.lastSource === 'keyboard', input.keyFor(0, 'a'), input.keyFor(0, 'b'), input.keyFor(0, 'c'));
  const apply = (t: Text) => {
    const d = t.data;
    if (d.indexOf('{A}') < 0 && d.indexOf('{B}') < 0 && d.indexOf('{C}') < 0) { if (orig.has(t) && shown.get(t) !== d) orig.delete(t); return; }
    if (!orig.has(t)) refs.push(new WeakRef(t));
    orig.set(t, d); const out = fmt(d); shown.set(t, out); t.data = out;
  };
  const scan = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) { apply(n as Text); return; }
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t: Node | null;
    while ((t = w.nextNode())) apply(t as Text);
  };
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') apply(m.target as Text);
      else m.addedNodes.forEach(scan);
    }
  }).observe(root, { subtree: true, childList: true, characterData: true });
  scan(root);
  input.onHintChange = () => {
    refs = refs.filter((r) => { const t = r.deref(); if (!t) return false; const o = orig.get(t); if (o === undefined) return false; const out = fmt(o); shown.set(t, out); t.data = out; return true; });
  };
}
