import type { Input } from '../core/input';
import { el } from './dom';
import { isTouchDevice } from './title';

/** Virtual stick (left half, floating origin) + A / B / pause buttons. Only shown on touch devices. */
export function mountTouch(parent: HTMLElement, input: Input, labels: { a: string; b: string; c?: string; pause: string }) {
  const root = el('div', 'touch', undefined, parent);
  root.hidden = !isTouchDevice();
  input.touch.active = !root.hidden;
  const zone = el('div', 'touch-zone', undefined, root);
  const stick = el('div', 'touch-stick', undefined, zone); const knob = el('div', 'touch-knob', undefined, stick);
  let sid = -1, ox = 0, oy = 0; const R = 50;
  zone.addEventListener('pointerdown', (e) => { sid = e.pointerId; ox = e.clientX; oy = e.clientY; stick.style.left = `${ox}px`; stick.style.top = `${oy}px`; stick.classList.add('on'); zone.setPointerCapture(e.pointerId); input.onAnyInput?.(); });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== sid) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const L = Math.hypot(dx, dy);
    if (L > R) { dx *= R / L; dy *= R / L; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.touch.sx = dx / R; input.touch.sy = -dy / R;
  });
  const end = (e: PointerEvent) => { if (e.pointerId !== sid) return; sid = -1; stick.classList.remove('on'); knob.style.transform = ''; input.touch.sx = input.touch.sy = 0; };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  const btn = (cls: string, text: string, on: (v: boolean) => void) => {
    const b = el('div', `touch-btn ${cls}`, text, root);
    b.setAttribute('role', 'button'); b.setAttribute('aria-label', text);
    b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); b.classList.add('on'); on(true); input.onAnyInput?.(); });
    const up = () => { b.classList.remove('on'); on(false); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    return b;
  };
  btn('touch-a', labels.a, (v) => { input.touch.a = v; });
  btn('touch-b', labels.b, (v) => { input.touch.b = v; });
  btn('touch-c', labels.c ?? 'C', (v) => { input.touch.c = v; });
  btn('touch-pause', labels.pause, (v) => { if (v) input.touch.pause = true; });
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && root.hidden) { root.hidden = false; input.touch.active = true; } });
  return root;
}
