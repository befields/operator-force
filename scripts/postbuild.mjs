// Post-build: rename to dist/operator-force.html (or, with --open, the general edition
// dist/operator-force-open.html) and audit the single file.
import { readFileSync, readdirSync, renameSync, existsSync, statSync } from 'node:fs';
const open = process.argv.includes('--open');
const src = 'dist/index.html', dst = open ? 'dist/operator-force-open.html' : 'dist/operator-force.html';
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
if (open) {
  // The general edition must carry none of the logo files (three.js's own SMAA textures are fine).
  const logos = ['src/assets/logo-redhat-reversed.png', ...readdirSync('src/assets/brand').filter((f) => f.endsWith('.png')).map((f) => 'src/assets/brand/' + f)];
  const left = logos.filter((f) => html.includes(readFileSync(f).toString('base64').slice(0, 400)));
  if (left.length) { console.error('[postbuild] FAIL: the general edition still embeds ' + left.join(', ')); process.exit(1); }
  console.log(`[postbuild] logo files embedded: 0 of ${logos.length}`);
}
