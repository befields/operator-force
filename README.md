# Operator Force (Open Source Tech Arcade)

Version 1.0.0. A 3D arcade shooter that teaches Red Hat products, shipped as **one offline HTML file**: `dist/operator-force.html`. The file makes no network requests. It carries all code, fonts, images, models and synthesized audio inside it, and a strict Content Security Policy blocks everything else.

## Play
- Double-click `dist/operator-force.html`. It opens in any current Chrome, Edge, Firefox or Safari. No server or internet is needed.
- Player 1: WASD or arrows to move, Space (or J) to fire (hold for autofire), C (or L) to charge the AI Beam (hold, release to fire), Left Shift (or K) for B (Playbook Strike, launch the pod, buy), Esc or P to pause.
- Player 2: IJKL to move, Right Shift or Numpad 0 to fire, Slash or Numpad 2 to charge, Enter or Numpad 1 for B. Press fire to join. J, K and L act for Player 1 only until Player 2 joins.
- Gamepads (any standard mapping) hot-plug: A fire, B special, X or right bumper/trigger charge. Touch devices get a virtual stick plus FIRE, B and BEAM buttons.
- Modes: **Booth Run** (about 3 minutes: Stage 1, a Debrief, then Stage 4) and **Full Run** (stages 1 to 6, with a mid-boss in stages 2 to 6).

## Booth setup
1. Copy `operator-force.html` to the booth machine and open it in a full-screen browser window. For a locked-down kiosk, start the browser in its kiosk or app mode pointed at the local file.
2. Open the admin menu with **Ctrl+Shift+A**, or tap the title logo **5 times within 3 seconds** (touch screens).
3. In admin, set:
   - **Mode and difficulty**: Booth Run with Booth difficulty is the default. Booth difficulty is gentler (slower bullets, smaller hitbox, auto-bomb once per life).
   - **Attract mode** and **idle seconds**: after this many idle seconds the title rolls into a self-playing demo, and any input returns to the title.
   - **Kiosk mode**: hides the exit hint and blocks right-click.
   - **Quality**: Auto (default), High, Medium or Low. Auto measures real frame time for 5 seconds after start and steps down High, then Medium, then Low until frames are under 20 ms, then locks. Pixel ratio is capped at 2 on every preset. Low also turns shadows off.
   - **Sound**: music, effects and volume.
   - **Accessibility**: Reduce flash (dimmer explosions and rings, slow 4 Hz invulnerability blink) and Colorblind-safe colours (bullet and pickup shapes are always distinct: red triangle, blue square, gold circle).
   - **Controls**: click an action, press the new key (Esc cancels). A key assigned to one action is removed from all others. "Reset controls" restores the defaults.
4. Settings are saved in the browser's local storage (`of.settings.v1`) for that browser profile, so set them once per machine.

## High scores
- Scores live in local storage (`of.scores.v1`), one table per mode, with names limited to 3 to 10 characters of A to Z, 0 to 9, space and dash.
- **Export**: admin, "Export scores (JSON)" downloads `operator-force-scores-YYYY-MM-DD.json`.
- **Import**: admin, "Import scores (JSON)" merges a previously exported file. Files over the size cap, malformed records and records whose checksum does not match are rejected. The checksum is tamper-evident, not tamper-proof.
- **Reset**: admin, "Reset scores", then type `RESET`.
- To collect scores from several booth machines, export from each and import them all into one machine.

## Editing text and questions
All player-facing copy (titles, stage names, product cards, Debrief questions, HUD labels, admin labels) is in `src/content/content.json`. Edit it, then run `npm run build`. The build fails if the file contains a URL-scheme string. Keep product names accurate; note that Insights now appears as "Red Hat Lightspeed (formerly Insights)".

## Adding a GLB model (optional)
Every model is procedural by default. To replace one with an authored model:
1. Put the file in `src/assets/models/<key>.glb`. The key is the model name in the game. Examples: `player`, `player2`, `drone`, `gunship`, `courier`, `platform`, `pickup-P`, `pickup-B`, `pickup-gold`, stage-specific keys such as `s2-turret`, `s4-vm`, `s5-gunship`, `s6-orb`. Search the source for `defineModel('` to see every key.
2. Conventions: the model's nose points along -Z, it is centred automatically and scaled to the same on-screen size as the model it replaces. Textures must be embedded in the GLB (no external files).
3. List the file, its author and licence in `LICENSES.json` under `models`.
4. Run `npm run build`. The GLB loader is only compiled in when at least one `.glb` is present, so the file grows only when you use it.
5. Optional check: `GLB_TEST=1 npx playwright test tests/glb.spec.ts`.
Bosses are assembled from several parts and cannot be replaced by a single GLB.

## Develop and build
- Requirements: Node 22 or newer, and a local Chrome for tests.
- `npm install`, then `npm run dev` for a live dev server.
- `npm run build` runs the type check, builds the single file and audits it: it fails on any external reference or URL-scheme string, and prints the file size.
- Two editions come from the same code. `npm run build` writes the Red Hat edition, `dist/operator-force.html`. `npm run build:open` writes the general edition, `dist/operator-force-open.html`: the arcade's name in type instead of the Red Hat logo, and no product icons. Product names in the copy and the fedora art stay. `npm run build:both` builds both; `src/edition.ts` holds the switch, and the build fails if a logo file ends up in the general edition.
- Toolchain (pinned in package.json): Vite 8, vite-plugin-singlefile, Three.js 0.187, TypeScript 7, Playwright 1.66.

## Tests and checks
- `npm run test:unit`: kit rules (Wingman, Pod, Meter, Uptime), score and settings validation, auto quality, key remapping.
- `npm run test:e2e`: the full Playwright suite against the built file, including every stage, both run modes end to end, HUD layout at 7 screen sizes, zero network requests, bullet readability (contrast) per stage and accessibility options. Set `CHROME_PATH` to use a different Chrome. Build first.
- `npm run lint:security`: ESLint with security rules plus bans on eval, string timers, `innerHTML`-style sinks and network APIs.
- `npm run audit`: npm dependency audit.
- See `SECURITY_REVIEW.md` for the OWASP-based review and `docs/AUDIO.md` for the audio design.

## Credits and licences
The code, original art, models, music, sound effects and text are licensed under the Apache License 2.0 (see `LICENSE`); see `CONTRIBUTING.md` to help. Not covered: the official Red Hat logo and Red Hat product icons in `src/assets/` (Red Hat trademarks); the Red Hat fonts (SIL Open Font License 1.1); three.js and the other packages listed in `LICENSES.json`, under their own licences. See `LICENSES.json`. The Red Hat logo and product icons are official Red Hat brand assets used unmodified; the general edition leaves them all out. Fonts are Red Hat Display and Red Hat Mono (SIL Open Font License). All music and sound effects are synthesized in code.
