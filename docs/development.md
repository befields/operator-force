# Developing Operator Force

How the game is built, tested and changed. The README has the short version.

## Run, build, test

To play, open `dist/operator-force.html` (or `dist/operator-force-open.html`) in a browser.

Requirements to build: Node 22 or newer, and a local Chrome for tests.

```bash
npm ci
npm run dev            # live dev server
npm run build          # type check, single-file build, audit -> dist/operator-force.html
npm run build:open     # general edition -> dist/operator-force-open.html
npm run build:both     # both editions
npm run test:unit      # kit rules, score and settings validation, auto quality, key remapping
npm run test:e2e       # full Playwright suite against the built file (build first)
npm run lint:security  # ESLint with security rules
npm run audit          # npm dependency audit
```

- `npm run build` runs the type check, builds the single file and audits it: it fails on any external reference or URL-scheme string, and prints the file size.
- `npm run test:unit`: kit rules (Wingman, Pod, Meter, Uptime), score and settings validation, auto quality, key remapping, and the learning rules: every threat's content, misses coming back once, and bots that confirm the highlighted option, take the first one or pick names seen on the HUD never securing the mission.
- `tests/learning.spec.ts`: the learning standard in the browser, both editions: objectives on the title and stage cards, cards that fire can't skip for 1.5 s, neutral tool call options, a wrong pick's why card holding with play paused, the miss coming back, tips pausing play, the Last call and teaching report after a loss, the report after a quit from pause, and a Booth Run played on prompts alone ending with threats left open.
- `npm run test:e2e`: the full Playwright suite against the built file, including every stage, both run modes end to end, HUD layout at 7 screen sizes, zero network requests, bullet readability (contrast) per stage and accessibility options. Set `CHROME_PATH` to use a different Chrome. Build first.
- `tests/phase4.spec.ts` also covers attract mode: the idle start after 20 s, `?demo=1` play that moves, scores and moves on to Stage 4 in both editions, `&label=0`, the loop, a key, click, tap or pad press that only returns to the title, storage that is byte-identical after demos, and reduced motion. Game time is stepped through the test hooks, so the idle wait takes no real time.
- `npm run lint:security`: ESLint with security rules plus bans on eval, string timers, `innerHTML`-style sinks and network APIs.
- `npm run audit`: npm dependency audit.
- CI runs everything above on every pull request and every push to main: both builds (and a check that the committed `dist/` files match), the unit tests, the full Playwright suite in headless Chrome (split into parallel jobs, plus the embedded GLB check with the test model), the security lint and the audit. CodeQL, a gitleaks secret scan and a dependency review run alongside, and an OWASP ZAP scan of the built game runs on pushes to main and weekly.
- See `SECURITY_REVIEW.md` for the OWASP-based review and `docs/AUDIO.md` for the audio design.

## Editing text and questions

All player-facing copy (titles, stage names, product cards, Debrief questions, HUD labels, admin labels) is in `src/content/content.json`. Edit it, then run `npm run build`. The build fails if the file contains a URL-scheme string. Tool call threats and the products they offer are in `threats` and `products`; the first tool of each threat is the right one, and every wrong one needs its own why line. Keep product names accurate; note that Insights now appears as "Red Hat Lightspeed (formerly Insights)". Product facts were last checked against official Red Hat pages on 2026-12-16; [`docs/facts.md`](facts.md) lists each claim with its source. That was a documentation check, not a Red Hat SA review, so an SA review is still welcome before booth use ([issue #4](https://github.com/befields/operator-force/issues/4)). When you change a product claim, update `docs/facts.md` too.

## Adding a GLB model (optional)

Every model is procedural by default. To replace one with an authored model:

1. Put the file in `src/assets/models/<key>.glb`. The key is the model name in the game. Examples: `player`, `player2`, `drone`, `gunship`, `courier`, `platform`, `pickup-P`, `pickup-B`, `pickup-gold`, stage-specific keys such as `s2-turret`, `s4-vm`, `s5-gunship`, `s6-orb`. Search the source for `defineModel('` to see every key.
2. Conventions: the model's nose points along -Z, it is centred automatically and scaled to the same on-screen size as the model it replaces. Textures must be embedded in the GLB (no external files).
3. List the file, its author and licence in `LICENSES.json` under `models`.
4. Run `npm run build`. The GLB loader is only compiled in when at least one `.glb` is present, so the file grows only when you use it.
5. Optional check: `GLB_TEST=1 npx playwright test tests/glb.spec.ts`.

Bosses are assembled from several parts and cannot be replaced by a single GLB.

## Two editions

Two editions come from the same code. `src/edition.ts` holds the switch, and the build fails if a logo file ends up in the general edition.

| File | Edition | Build | What's different |
| --- | --- | --- | --- |
| `dist/operator-force.html` | Red Hat edition | `npm run build` | Shows the official Red Hat logo and Red Hat product icons. |
| `dist/operator-force-open.html` | General edition | `npm run build:open` | The arcade's name in type instead of the Red Hat logo, and no product icons. Product names in the copy and the fedora art stay. |

`npm run build:both` builds both.

## How it's made

TypeScript and Three.js, bundled by Vite with `vite-plugin-singlefile` into one HTML file. Every model is procedural by default, built in code, and all music and sound effects are synthesized in code. Stages 1, 3 and 5 scroll top-down and stages 2, 4 and 6 scroll sideways; the camera swings around the ship between them. Toolchain (pinned in package.json): Vite 8, vite-plugin-singlefile, Three.js 0.187, TypeScript 7, Playwright 1.66.

```text
src/
  main.ts          start-up, title, global keys
  edition.ts       Red Hat or general edition switch
  content/         content.json: every player-facing line, card and Debrief question
  core/            input (keyboard, gamepad, touch, remapping) and screen scaling
  game/            the run, stages, enemies, bosses, kits, camera director
  render/          Three.js scene, effects, procedural models, optional GLB loader
  audio/           synthesized music and sound effects
  ui/              HUD, cards, Debrief, name entry, admin menu
  data/            scores and settings (local storage, validation)
  assets/          fonts, official Red Hat logo and product icons, optional models
scripts/           post-build audit, security lint, GLB flag
tests/             Playwright end-to-end specs and unit specs
docs/              audio design, product fact sources, screenshots
```

## Reporting a bug

Open an issue on GitHub with the stage and kit, what you did, what you expected and what happened, plus your browser, input device and which edition. A screenshot helps.
