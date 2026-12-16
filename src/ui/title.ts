import content from '../content/content.json';
import logoUrl from '../assets/logo-redhat-reversed.png';
import { el } from './dom';
import { OPEN_EDITION } from '../edition';

/** Game version from package.json, set by vite.config.ts at build time. */
declare const __OF_VERSION__: string;

export function isTouchDevice(): boolean {
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

/** Phase 0 title screen: logo, game name, prompt. No game flow yet. */
export function mountTitle(root: HTMLElement): HTMLElement {
  const t = content.title;
  const wrap = el('section', 'title');
  wrap.setAttribute('aria-label', 'Title screen');

  const top = el('div', 'title-top', undefined, wrap);
  const logoWrap = el('div', 'logo-wrap', undefined, top);
  if (OPEN_EDITION) {
    el('div', 'logo-word', 'Open Source Arcade', logoWrap); // general edition: the arcade's name, no logo
  } else {
    const logo = el('img', 'logo', undefined, logoWrap);
    logo.src = logoUrl;
    logo.alt = 'Red Hat';
    logo.draggable = false;
    logo.decoding = 'sync';
  }
  el('div', 'chip', t.buildLabel, top);

  const center = el('div', 'title-center', undefined, wrap);
  el('p', 'series', t.series, center);
  const h1 = el('h1', 'game-name', undefined, center);
  const [first, ...rest] = t.gameName.split(' ');
  el('span', 'accent', first, h1);
  h1.appendChild(document.createTextNode(' ' + rest.join(' ')));
  el('div', 'rule', undefined, center);
  el('p', 'tagline', t.tagline, center);

  const bottom = el('div', 'title-bottom', undefined, wrap);
  el('div', 'press', isTouchDevice() ? t.pressStartTouch : t.pressStart, bottom);
  const footer = el('div', 'footer', undefined, bottom);
  el('span', undefined, t.footer, footer);
  el('span', 'hi', 'HI 000000', footer);
  el('span', undefined, 'v' + __OF_VERSION__, footer);

  root.appendChild(wrap);
  return wrap;
}
