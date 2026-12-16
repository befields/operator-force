// Security lint: TypeScript 7 has no JS API for typescript-eslint, so strip types with the
// bundler's own transformer (rolldown/oxc) into a temp folder and run eslint-plugin-security
// plus the core no-eval rules on that JavaScript. Line numbers stay close to the sources.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { transformSync } from 'rolldown/utils';
import { ESLint } from 'eslint';
import security from 'eslint-plugin-security';

const SRC = 'src', TMP = '.lint-tmp';
rmSync(TMP, { recursive: true, force: true });
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
let n = 0;
for (const f of walk(SRC).filter((f) => f.endsWith('.ts'))) {
  const out = transformSync(f, readFileSync(f, 'utf8'), { sourcemap: false });
  if (out.errors?.length) { console.error(f, out.errors); process.exit(1); }
  const dst = join(TMP, relative(SRC, f)).replace(/\.ts$/, '.js'); mkdirSync(dirname(dst), { recursive: true }); writeFileSync(dst, out.code); n++;
}
const eslint = new ESLint({
  cwd: process.cwd(), overrideConfigFile: true,
  overrideConfig: [{
    files: ['**/*.js'], languageOptions: { ecmaVersion: 2024, sourceType: 'module' },
    plugins: { security },
    rules: {
      ...security.configs.recommended.rules,
      'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error', 'no-script-url': 'error',
      'no-restricted-properties': ['error', { property: 'innerHTML', message: 'Use textContent.' }, { property: 'outerHTML' }, { property: 'insertAdjacentHTML' }],
      'no-restricted-globals': ['error', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'],
    },
  }],
});
const results = await eslint.lintFiles([`${TMP}/**/*.js`]);
let errors = 0, warnings = 0; const lines = [];
for (const r of results) for (const m of r.messages) {
  (m.severity === 2 ? errors++ : warnings++);
  lines.push(`${relative(TMP, r.filePath).replace(/\.js$/, '.ts')}:${m.line} ${m.severity === 2 ? 'error' : 'warn'} ${m.ruleId} ${m.message}`);
}
console.log(lines.join('\n'));
console.log(`[lint-security] ${n} files, ${errors} errors, ${warnings} warnings`);
rmSync(TMP, { recursive: true, force: true });
process.exit(errors ? 1 : 0);
