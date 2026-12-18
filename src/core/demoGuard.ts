/**
 * Attract (demo) mode input guard. While the demo runs, the first key, click, tap or touch ends it and is swallowed
 * in the capture phase, so it never reaches the game (no run starts, no title button is pressed). The rest of that
 * input is swallowed too: key repeats and the keyup of the same key, and the pointerup / mouseup / click / touchend
 * that follow the press. Gamepads are polled, so main.ts ends the demo on a pad press itself.
 * Install it before any other listener so it runs first.
 */
export function installDemoGuard(target: Window, opts: { active(): boolean; exit(): void; activity(): void }) {
  const heldKeys = new Set<string>();
  let pointerUntil = 0;
  const stop = (e: Event) => { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); };
  target.addEventListener('keydown', (e) => {
    if (heldKeys.has(e.code)) { stop(e); return; } // repeats of the key that ended the demo
    if (!opts.active()) { opts.activity(); return; }
    heldKeys.add(e.code); stop(e); opts.exit();
  }, { capture: true });
  target.addEventListener('keyup', (e) => { if (heldKeys.delete(e.code)) stop(e); }, { capture: true });
  target.addEventListener('blur', () => heldKeys.clear());
  for (const type of ['pointerdown', 'mousedown', 'touchstart'] as const) {
    target.addEventListener(type, (e) => {
      if (performance.now() < pointerUntil) { stop(e); return; } // the touch that ended it also fires mouse events
      if (!opts.active()) { opts.activity(); return; }
      pointerUntil = performance.now() + 800; stop(e); opts.exit();
    }, { capture: true, passive: false });
  }
  for (const type of ['pointerup', 'mouseup', 'touchend', 'click', 'dblclick', 'contextmenu'] as const) {
    target.addEventListener(type, (e) => {
      if (performance.now() >= pointerUntil) return;
      stop(e); if (type === 'click') pointerUntil = performance.now() + 50;
    }, { capture: true, passive: false });
  }
  target.addEventListener('wheel', () => { if (!opts.active()) opts.activity(); }, { capture: true, passive: true });
}
