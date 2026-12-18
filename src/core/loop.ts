/** Fixed-step simulation (60 Hz) with variable-rate rendering. Pauses when the tab is hidden. */
export const STEP = 1 / 60;

export function startLoop(update: (dt: number) => void, render: (alpha: number, dtReal: number) => void) {
  let acc = 0, last = performance.now(), hidden = document.hidden, manual = false;
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; last = performance.now(); acc = 0; });
  function tick(now: number) {
    requestAnimationFrame(tick);
    if (hidden || manual) { last = now; return; }
    // the first frame's timestamp can be older than `last` (load time): never let it go negative and stall updates
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) { update(STEP); acc -= STEP; n++; }
    if (n === 5) acc = 0;
    render(acc / STEP, dt);
  }
  requestAnimationFrame(tick);
  return {
    /** Test hook: stop the RAF loop and drive frames manually. */
    setManual(m: boolean) { manual = m; },
    step(seconds: number) {
      const steps = Math.round(seconds / STEP);
      for (let i = 0; i < steps; i++) update(STEP);
      render(0, STEP);
    },
    /** Test hook: advance the simulation without drawing (fast headless runs). */
    simulate(seconds: number) {
      const steps = Math.round(seconds / STEP);
      for (let i = 0; i < steps; i++) update(STEP);
    },
  };
}
