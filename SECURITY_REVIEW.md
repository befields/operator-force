# Operator Force: security review (OWASP-minded)

Scope: `dist/operator-force.html` v1.0.0. It is one offline HTML file with no server, no accounts and no network use. Reviewed 2026-12-15 against PROMPT.md section 13. Every item below is backed by a check that runs in the build or in the test suite.

## Summary

| Area | Status | Evidence |
|---|---|---|
| Network requests | None | `tests/phase0.spec.ts` "built file makes zero network requests" intercepts every request: only the file itself, `data:` and `blob:` are allowed. `tests/glb.spec.ts` repeats this with an embedded model. |
| Content Security Policy | Strict, scripts and styles by hash | CSP meta in `index.html`, hashed by `scripts/postbuild.mjs`; checked in `tests/phase0.spec.ts`. |
| Code injection (eval, `new Function`, string timers) | None in app code | `npm run lint:security`: `no-eval`, `no-implied-eval` and `no-new-func` are errors, and there are 0 errors. Three.js uses none of these at runtime. |
| HTML injection | No `innerHTML` with any data | All text goes through `textContent` (`src/ui/dom.ts`). The lint bans `innerHTML`, `outerHTML` and `insertAdjacentHTML` as errors, and there are 0 hits. |
| Imported data | Validated | Score import: size cap (256 KB) before reading, JSON parse, allow-listed keys, type and range checks, name rules, max records, per-record checksum (`src/data/scores.ts`). Settings and remapped keys are re-sanitized on every load and save (`src/data/settings.ts`). Covered by `tests/unit/data.spec.ts` and the admin test in `tests/phase4.spec.ts`. |
| Third-party scripts | None | Single file. The bundle holds only app code, Three.js and inlined fonts and images. `scripts/postbuild.mjs` fails the build on any external `src`/`href` or any URL-scheme string. |
| Dependencies | `npm audit`: 0 vulnerabilities | Runtime dependencies: `three`, `@fontsource/red-hat-display`, `@fontsource/red-hat-mono`. All versions are pinned exactly. |
| Static scan | 0 errors, 213 warnings (triaged) | `npm run lint:security` (eslint 10.17.0 + eslint-plugin-security 4.2.1). See below. |

## CSP

`index.html` (used by the dev server, which injects styles):

```
default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:;
media-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'
```

The built files: `scripts/postbuild.mjs` replaces `'unsafe-inline'` with the SHA-256 hashes of the one inlined script and the one inlined stylesheet, so nothing else can run or style the page:

```
default-src 'none'; script-src 'sha256-...'; style-src 'sha256-...'; img-src data: blob:;
media-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'
```

- **What matches the brief:** the policy starts from the one in the brief. It adds `base-uri 'none'` and `form-action 'none'` and swaps `'unsafe-inline'` for hashes in the build; all three only tighten it. Inline styles set from code go through the CSSOM (`element.style`), which a CSP does not restrict.
- **Checked:** `tests/phase0.spec.ts` fails if the built policy allows `'unsafe-inline'` or loses `default-src 'none'` or `connect-src 'none'`, and the whole browser suite fails on any page error, so a wrong hash cannot slip through.
- **`frame-ancestors`:** only works as a response header, so it is the host's job; the OWASP ZAP rule that asks for it is ignored in `.zap/rules.tsv` for that reason.
- **No `'unsafe-eval'`:** nothing needs it.
- **Optional GLB models:** these are parsed from memory with GLTFLoader. Their textures load through `<img>` with `blob:` URLs, which `img-src blob:` allows. The default ImageBitmapLoader would `fetch()` those URLs and be blocked by `connect-src 'none'`, so it is replaced (`src/render/glb.ts`). The CSP needed no change.

## Static scan triage (eslint-plugin-security)

TypeScript 7 has no JavaScript API, so typescript-eslint cannot parse the sources. `scripts/lint-security.mjs` therefore strips types with the bundler's own transformer (rolldown/oxc) and lints the resulting JavaScript.

| Finding | Count | Fix |
|---|---|---|
| `detect-unsafe-regex` in the HUD score formatter | 1 | Fixed: the regex was replaced with a plain loop. |
| `detect-object-injection` | 213 | Reviewed. These are numeric array indexing in pools and render loops, constant key lists (kit IDs, key actions, medal kinds), or keys from validated data. Where an import or `localStorage` feeds a key (scores, settings, remapped keys), only allow-listed keys are read or written, so `__proto__` and similar keys are dropped. Kept as warnings so new sinks stay visible. |
| `no-eval`, `no-implied-eval`, `no-new-func`, `no-script-url`, banned HTML sinks, banned network globals (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`) | 0 | None found. |

## Data handling

- **What is stored:** high scores and admin settings, in `localStorage`. Access is wrapped in try/catch, and the game falls back to memory when storage is blocked.
- **Player names:** 3 to 10 characters from an allow-list. Markup is rejected.
- **Score checksum:** detects edited or corrupted import files. It is tamper-evident only: the key ships in the file, so a determined person with DevTools can forge scores. This is acceptable for a booth leaderboard with no prizes tied to it. If prizes are involved, read the final scores off the screen.
- **Personal data:** none collected. There is no upload, analytics or telemetry code.
- **Export:** a local JSON download through a `blob:` URL that is revoked after use.

## Kiosk and admin

- **Admin access:** the menu opens with Ctrl+Shift+A or 5 taps on the logo. There is no password, so treat the booth machine as physically supervised.
- **Score reset:** needs the typed word RESET.
- **Kiosk mode:** hides the exit hint and disables right-click. It does not lock the browser. Use the browser's or the operating system's own kiosk mode (for example, Chrome's `--kiosk` flag) for that.
- **Test hooks:** `window.__of` stays in the build so the shipped file is the tested file. It only changes the local game session. It gives nothing beyond what DevTools already gives a local user.

## Addendum 2026-12-17: attract mode and URL options

- **New input from outside:** two URL query options, `demo` (only the exact value `1` does anything) and `label` (only `0` does anything). They are compared, never parsed further, never shown on the page and never stored (`src/main.ts`). No other part of the URL is read.
- **No writes during the demo:** `blockWrites()` in `src/core/storage.ts` drops every `setItem` while the demo runs, so a demo can't change scores or settings even through a path we didn't think of. Tested: storage is byte-identical after demo runs and an exit (`tests/phase4.spec.ts`), and in `tests/unit/data.spec.ts`.
- **Input that ends the demo:** `src/core/demoGuard.ts` is the first listener on the page and swallows that input in the capture phase (key, its repeats and keyup; pointer, mouse, touch and the click after), so it can't start a run, toggle sound or press a title button. It adds no network use, storage or HTML sink. `npm run lint:security`: 0 errors.
- **Sound:** `?demo=1` mutes the demo; the idle demo follows the player's own sound settings, and the browser still blocks audio until a first gesture.

## Residual risks (accepted)

1. **Local score forgery** is possible through DevTools or the test hooks. There is no server to verify scores.
2. **`'unsafe-inline'` scripts** are needed for the single-file build. This is mitigated by the absence of any user-to-HTML path and by `connect-src 'none'`.
3. **Trademarks:** Red Hat logos and icons are used unmodified under brand standards. See LICENSES.json.

## How to re-run

```
npm ci
npm run build            # type check, bundle, postbuild audit (external refs, URL-scheme strings)
npm run lint:security    # eslint-plugin-security on app code
npm audit                # dependency advisories
npx playwright test      # includes the zero-network and data-validation tests
```
