// Post-build: rename to dist/operator-force.html and audit the single file.
import { readFileSync, renameSync, existsSync, statSync } from 'node:fs';
const src = 'dist/index.html', dst = 'dist/operator-force.html';
if (existsSync(src)) renameSync(src, dst);
const html = readFileSync(dst, 'utf8');
const size = statSync(dst).size;
const scheme = /\b(?:https?|wss?|ftp):\/\//gi;
const hits = [...html.matchAll(scheme)].map((m) => html.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' '));
const external = /<(?:script|link|img)[^>]+(?:src|href)=["'](?!data:|#)[^"']+/gi;
console.log(`[postbuild] ${dst}: ${(size / 1024 / 1024).toFixed(2)} MB`);
console.log(`[postbuild] external src/href attributes: ${(html.match(external) || []).length}`);
console.log(`[postbuild] URL-scheme strings: ${hits.length}`);
for (const h of hits) console.log("   ..." + h + "...");
if (hits.length || (html.match(external) || []).length) { console.error("[postbuild] FAIL: network-capable references found"); process.exit(1); }
