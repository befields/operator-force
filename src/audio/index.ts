import { AudioEngine } from './engine';
import { Music } from './music';
import { Sfx } from './sfx';

/** Single shared audio stack. Silent until unlock() runs from a user gesture. */
export const engine = new AudioEngine();
export const music = new Music(engine);
export const sfx = new Sfx(engine);
export type { SfxName } from './sfx';
export type { TrackId, Section } from './music';
