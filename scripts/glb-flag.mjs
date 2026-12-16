// Build-time flag for vite.config.ts: true when src/assets/models holds at least one .glb.
import { existsSync, readdirSync } from 'node:fs';
export const hasGlb = existsSync('src/assets/models') && readdirSync('src/assets/models').some((f) => f.endsWith('.glb'));
