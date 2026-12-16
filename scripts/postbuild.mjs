// Post-build: rename to dist/operator-force.html (or, with --open, the general edition
// dist/operator-force-open.html), swap 'unsafe-inline' in the CSP for hashes of the inlined
// script and style, and audit the single file.
import { readFileSync, writeFileSync, readdirSync, renameSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const open = process.argv.includes('--open');
const src = 'dist/index.html', dst = open ? 'dist/operator-force-open.html' : 'dist/operator-force.html';
if (existsSync(src)) renameSync(src, dst);
let html = readFileSync(dst, 'utf8');
// The dev server injects styles, so index.html allows 'unsafe-inline'. The built file holds exactly
// the inlined bundle and stylesheet, so its policy allows only those, by SHA-256 hash.
const sha = (s) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)].map((m) => m[1]);
const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\b[^>]*>/gi)].map((m) => m[1]);
const cspMeta = /(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(")/;
if (!scripts.length || !cspMeta.test(html)) { console.error('[postbuild] FAIL: no inline script or no CSP meta tag'); process.exit(1); }
html = html.replace(cspMeta, (_, a, policy, b) => a + policy
  .replace("script-src 'self' 'unsafe-inline'", `script-src ${scripts.map(sha).join(' ')}`)
  .replace("style-src 'unsafe-inline'", `style-src ${styles.map(sha).join(' ')}`) + b);
if (html.match(cspMeta)[2].includes('unsafe-inline')) { console.error('[postbuild] FAIL: the CSP still allows unsafe-inline'); process.exit(1); }
writeFileSync(dst, html);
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
