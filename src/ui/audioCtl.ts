import content from '../content/content.json';
import { el } from './dom';

/** Music / SFX toggles and a volume slider (title screen and pause). */
export function mountAudioCtl(parent: HTMLElement, get: () => { music: boolean; sfx: boolean; volume: number }, set: (v: { music: boolean; sfx: boolean; volume: number }) => void): { root: HTMLElement; refresh(): void } {
  const t = content.audioUi;
  const root = el('div', 'audio-ctl', undefined, parent);
  const mk = (label: string, key: 'music' | 'sfx') => {
    const b = el('button', 'actl-btn', label, root); b.type = 'button';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const s = get(); set({ ...s, [key]: !s[key] }); refresh(); });
    return b;
  };
  const mb = mk(t.music, 'music'), sb = mk(t.sfx, 'sfx');
  const lab = el('label', 'actl-vol', undefined, root); el('span', undefined, t.volume, lab);
  const r = el('input', undefined, undefined, lab); r.type = 'range'; r.min = '0'; r.max = '1'; r.step = '0.05';
  r.addEventListener('input', () => { const s = get(); set({ ...s, volume: Number(r.value) }); });
  r.addEventListener('pointerdown', (e) => e.stopPropagation());
  const refresh = () => { const s = get(); mb.classList.toggle('off', !s.music); sb.classList.toggle('off', !s.sfx); mb.setAttribute('aria-pressed', String(s.music)); sb.setAttribute('aria-pressed', String(s.sfx)); r.value = String(s.volume); };
  refresh();
  return { root, refresh };
}
