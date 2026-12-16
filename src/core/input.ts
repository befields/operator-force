/**
 * Unified input: keyboard (P1 + P2), Gamepad API (hot-plug), touch (virtual stick
 * + buttons). Produces one PadState per player each frame.
 *
 * Key conflict in the brief: P1 uses J/K for A/B, P2 moves with IJKL. J/K count
 * for P1 only while P2 has not joined.
 */
export interface PadState {
  x: number; y: number;           // -1..1, y up
  a: boolean; b: boolean;         // held (A fire / autofire, B special)
  aDown: boolean; bDown: boolean; // pressed this frame
  aUp: boolean;                   // released this frame
  c: boolean; cDown: boolean; cUp: boolean; // C: charge the AI Beam (hold, release to fire)
  start: boolean;                 // pause/start pressed this frame
  any: boolean;                   // any input pressed this frame
  source: 'none' | 'keyboard' | 'gamepad' | 'touch';
}
const blank = (): PadState => ({ x: 0, y: 0, a: false, b: false, aDown: false, bDown: false, aUp: false, c: false, cDown: false, cUp: false, start: false, any: false, source: 'none' });

export type KeyAction = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'c' | 'start';
export const KEY_ACTIONS: KeyAction[] = ['up', 'down', 'left', 'right', 'a', 'b', 'c', 'start'];
/** Remapped keys: one primary key code per player and action (validated in settings). */
export type KeyMap = { p1: Partial<Record<KeyAction, string>>; p2: Partial<Record<KeyAction, string>> };
type Binding = Record<KeyAction, string[]> & { aAlt: string[]; bAlt: string[]; cAlt: string[] };
const DEFAULT_KB: { p1: Binding; p2: Binding } = {
  p1: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], a: ['Space'], b: ['ShiftLeft'], c: ['KeyC'], aAlt: ['KeyJ'], bAlt: ['KeyK'], cAlt: ['KeyL'], start: ['Escape', 'KeyP'] },
  p2: { up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], a: ['ShiftRight', 'Numpad0'], b: ['Enter', 'NumpadEnter', 'Numpad1'], c: ['Slash', 'Numpad2'], start: [], aAlt: [], bAlt: [], cAlt: [] },
};
/** Key codes allowed for remapping (letters, digits, arrows, numpad, a few named keys). */
export const KEY_CODE_RE = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9A-Za-z]{1,8}|Arrow(Up|Down|Left|Right)|Space|Enter|Escape|Backspace|Tab|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Backslash|Minus|Equal|Backquote)$/;
/**
 * Effective bindings: a remapped key becomes the action's primary key and is removed from
 * every other action (both players), so one key never does two things.
 */
export function buildBindings(map?: KeyMap | null): { p1: Binding; p2: Binding } {
  const out = { p1: clone(DEFAULT_KB.p1), p2: clone(DEFAULT_KB.p2) };
  const taken = new Map<string, string>(); // code -> "p1.a"
  for (const pl of ['p1', 'p2'] as const) for (const act of KEY_ACTIONS) { const c = map?.[pl]?.[act]; if (c && KEY_CODE_RE.test(c) && !taken.has(c)) taken.set(c, `${pl}.${act}`); }
  for (const pl of ['p1', 'p2'] as const) {
    const b = out[pl];
    for (const k of Object.keys(b) as (keyof Binding)[]) b[k] = b[k].filter((c) => !taken.has(c) || taken.get(c) === `${pl}.${k}`);
    for (const act of KEY_ACTIONS) { const c = map?.[pl]?.[act]; if (c && taken.get(c) === `${pl}.${act}`) b[act] = [c, ...b[act].filter((x) => x !== c)]; }
  }
  return out;
}
function clone(b: Binding): Binding { const o = {} as Binding; for (const k of Object.keys(b) as (keyof Binding)[]) o[k] = [...b[k]]; return o; }

/** Connected gamepads, or an empty list when the API is missing or throws. */
function readGamepads(): (Gamepad | null)[] {
  try {
    return navigator.getGamepads ? [...navigator.getGamepads()] : [];
  } catch {
    // blocked by a permissions policy (an embed without allow="gamepad", headless Chrome on file://)
    return [];
  }
}

export class Input {
  readonly pads: [PadState, PadState] = [blank(), blank()];
  p2Joined = false;
  private keys = new Set<string>();
  /** Keys pressed since the last poll, so a tap that goes down and up between two frames still counts. */
  private tapped = new Set<string>();
  private prev: [{ a: boolean; b: boolean; c: boolean; s: boolean }, { a: boolean; b: boolean; c: boolean; s: boolean }] = [{ a: false, b: false, c: false, s: false }, { a: false, b: false, c: false, s: false }];
  private anyKey = false;
  private kb = buildBindings(null);
  /** Apply remapped keys from settings. */
  setKeyMap(map: KeyMap | null) { this.kb = buildBindings(map); this.keys.clear(); this.tapped.clear(); this.onHintChange?.(); }
  /** Device the player used last; button prompts show keyboard keys only for 'keyboard'. */
  lastSource: 'keyboard' | 'gamepad' | 'touch' = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches ? 'touch' : 'keyboard';
  onHintChange: (() => void) | null = null;
  private setSource(s: 'keyboard' | 'gamepad' | 'touch') { if (s !== this.lastSource) { this.lastSource = s; this.onHintChange?.(); } }
  /** Primary key code for a player's action (for the admin and help screens). */
  keyFor(p: 0 | 1, act: KeyAction): string { return this.kb[p === 0 ? 'p1' : 'p2'][act][0] ?? ''; }
  touch = { active: false, sx: 0, sy: 0, a: false, b: false, c: false, pause: false };
  onAnyInput: (() => void) | null = null;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) this.anyKey = true;
      this.keys.add(e.code); this.tapped.add(e.code);
      this.setSource('keyboard');
      this.onAnyInput?.();
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => { this.keys.clear(); this.tapped.clear(); });
    target.addEventListener('gamepadconnected', () => this.onAnyInput?.());
  }

  private k(codes: string[]) { for (const c of codes) if (this.keys.has(c) || this.tapped.has(c)) return true; return false; }

  poll(): void {
    const any = this.anyKey; this.anyKey = false;
    const gps = readGamepads().filter((g): g is Gamepad => !!g && g.connected);
    for (let p = 0; p < 2; p++) {
      const s = this.pads[p]; const map = p === 0 ? this.kb.p1 : this.kb.p2;
      let x = 0, y = 0, a = false, b = false, c = false, st = false, src: PadState['source'] = 'none';
      // keyboard
      const kx = (this.k(map.right) ? 1 : 0) - (this.k(map.left) ? 1 : 0);
      const ky = (this.k(map.up) ? 1 : 0) - (this.k(map.down) ? 1 : 0);
      let ka = this.k(map.a), kb = this.k(map.b), kc = this.k(map.c);
      if (p === 0 && !this.p2Joined) { ka = ka || this.k(map.aAlt); kb = kb || this.k(map.bAlt); kc = kc || this.k(map.cAlt); }
      if (kx || ky || ka || kb || kc) src = 'keyboard';
      x += kx; y += ky; a = a || ka; b = b || kb; c = c || kc; st = st || this.k(map.start);
      // gamepad p
      const g = gps[p];
      if (g) {
        const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
        const btn = (i: number) => !!g.buttons[i]?.pressed;
        const gx = dz(g.axes[0] ?? 0) + (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
        const gy = -dz(g.axes[1] ?? 0) + (btn(12) ? 1 : 0) - (btn(13) ? 1 : 0);
        const ga = btn(0), gb = btn(1), gc = btn(2) || btn(5) || btn(7); // X / right bumper / right trigger charge
        if (gx || gy || ga || gb || gc) src = 'gamepad';
        x += gx; y += gy; a = a || ga; b = b || gb; c = c || gc; st = st || btn(9);
      }
      // touch -> P1
      if (p === 0 && this.touch.active) {
        if (this.touch.sx || this.touch.sy || this.touch.a || this.touch.b || this.touch.c) src = 'touch';
        x += this.touch.sx; y += this.touch.sy; a = a || this.touch.a; b = b || this.touch.b; c = c || this.touch.c; st = st || this.touch.pause;
        this.touch.pause = false;
      }
      const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
      const pr = this.prev[p];
      s.x = x; s.y = y; s.a = a; s.b = b;
      s.c = c; s.cDown = c && !pr.c; s.cUp = !c && pr.c;
      s.aDown = a && !pr.a; s.bDown = b && !pr.b; s.aUp = !a && pr.a; s.start = st && !pr.s;
      s.any = s.aDown || s.bDown || s.cDown || s.start || (p === 0 && any);
      if (src !== 'none') { s.source = src; if (src !== 'keyboard') this.setSource(src); }
      pr.a = a; pr.b = b; pr.c = c; pr.s = st;
    }
    this.tapped.clear();
  }
}
