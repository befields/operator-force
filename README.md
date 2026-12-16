<div align="center">

<img src="docs/screenshots/title.webp" alt="Operator Force title screen: two fighter jets fly low over a night city of glowing towers under the title and the line Take back hybrid infrastructure from The Sprawl" width="800">

# Operator Force

**Take back hybrid infrastructure in a 3D arcade shooter where you pick the right Red Hat tool for each threat. Six stages, five weapon kits, tool calls mid-stage and a debrief between stages. Two players on one keyboard.**

[![Play in your browser](https://img.shields.io/badge/play-in%20your%20browser-ee0000)](https://befields.github.io/arcade-remix/#play=operator-force)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![One HTML file](https://img.shields.io/badge/one-HTML%20file-f5921b)](#run-it-build-it-test-it)
[![Works offline](https://img.shields.io/badge/works-offline-2e7d32)](#run-it-build-it-test-it)
[![CI](https://github.com/befields/operator-force/actions/workflows/ci.yml/badge.svg)](https://github.com/befields/operator-force/actions/workflows/ci.yml)
[![CodeQL](https://github.com/befields/operator-force/actions/workflows/codeql.yml/badge.svg)](https://github.com/befields/operator-force/actions/workflows/codeql.yml)
[![Security](https://github.com/befields/operator-force/actions/workflows/security.yml/badge.svg)](https://github.com/befields/operator-force/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/befields/operator-force/badge)](https://scorecard.dev/viewer/?uri=github.com/befields/operator-force)

### [▶ Play now](https://befields.github.io/arcade-remix/#play=operator-force)

</div>

## What it is

*Operator Force (Open Source Tech Arcade)*, version 1.1.0, is a 3D arcade shooter that teaches you to pick the right Red Hat product for a problem, shipped as **one offline HTML file**: `dist/operator-force.html`. Fly Hatbot (and Silver, if a friend joins) through six stages to take back hybrid infrastructure from The Sprawl. During each stage, threats arrive as **tool calls**: play stops, the threat is described in plain words, and you pick one of three products. The right tool clears the wave and powers you up; a wrong one does nothing to the threat, and a card says why it falls short and which tool fits. A missed threat comes back later in the run for a second try. A Debrief between stages asks scenario questions, and the end report (win, loss or quit) lists what you can now do, every miss with the right answer, the products you used with their docs, and the next step. A Booth Run takes about 5 minutes; the Full Run takes longer.

The file makes no network requests. It carries all code, fonts, images, models and synthesized audio inside it, and a strict Content Security Policy blocks everything else.

## 🎓 What you'll learn

- **Which Red Hat product fits a real problem**: edge fleets, unpatched servers, scattered clusters, old VMs, unsigned images, unmanaged AI.
- **Why the near misses fall short**, so you can tell similar products apart (Satellite or Edge Manager? Trusted Artifact Signer or Advanced Cluster Security?).

You learn it by doing it: a tool call can only be won by knowing which tool fits the threat. The options are drawn the same, in a shuffled order, with no icons or colours, and the stage card never names the answer. Each stage's card lists its objectives:

| Stage | Problem | You'll learn | Tools you'll choose |
| --- | --- | --- | --- |
| 1 · Edge Skies | Remote devices are hard to update and secure, and some have been hijacked. | Which tool enrolls a fleet of small devices and keeps them updated; what a lightweight edge OS is for; how one automated fix reaches many systems the same way | Red Hat Edge Manager, Red Hat Device Edge, Red Hat Ansible Automation Platform |
| 2 · Data Center Run | Unpatched servers and configuration drift across the data center. | How to patch many RHEL servers from one place; when a kernel fix can go in without a reboot; how to find which servers a new CVE affects | Red Hat Satellite, kernel live patching (kpatch), Red Hat Lightspeed |
| 3 · Cloud Storm | Clusters scattered across clouds, with no single point of control. | How to manage many clusters from one control point; what stops a hijacked process reaching files; why one app platform across clouds saves rework | Red Hat Advanced Cluster Management for Kubernetes, SELinux, Red Hat OpenShift |
| 4 · Inside the Sprawl | Legacy VM sprawl: old virtual machines tangled across separate tools and teams. | How old VMs and containers can run on one platform; what a Kubernetes Operator does, and its capability levels; what a service mesh does | Red Hat OpenShift Virtualization, Kubernetes Operators managed on OpenShift, Red Hat OpenShift Service Mesh |
| 5 · Supply Chain Gauntlet | Tampered dependencies slip into builds and look just like the real thing. | What a signature proves, and what it doesn't; where builds should run; what guards containers while they run | Red Hat Trusted Artifact Signer, Red Hat OpenShift Pipelines, Red Hat Advanced Cluster Security for Kubernetes |
| 6 · The Core | Shadow AI: models running with no oversight or lifecycle. | What shadow AI is and what brings it under control; which tool builds, serves and monitors models, and which serves them at scale | Red Hat OpenShift AI, Red Hat AI Inference |

The **Booth Run** (stages 1 and 4) asks six tool calls: edge fleet, one fix for 300 servers and 40 unpatched RHEL servers in Stage 1; old VMs, a database to install and back up, and a container breaking policy at run time in Stage 4. Its Debrief asks three questions, one of them on Red Hat AI. The wrong options are near misses from the same family, and `docs/facts.md` lists the source for every line.

Pick-ups also stand for products doing their real jobs (**P** items enroll helpers like Red Hat Edge Manager, **B** fires a Playbook Strike like Ansible Automation Platform, crystals summon an Operator Pod), and a tech tip pauses play to explain each one the first time you collect it.

## 🎮 How to play

Double-click `dist/operator-force.html`. It opens in any current Chrome, Edge, Firefox or Safari. No server or internet is needed. Press fire to start.

**Goal:** survive each stage and beat its boss. When a threat arrives, play stops: read it, pick the tool that fixes it (move and fire, tap it, or press 1 to 3), and the right one clears the wave. Pause (Esc, P, Start or II) shows how to play again, and Q (B on a gamepad, END RUN on touch) ends the run and shows your report.

| | Player 1 | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Move | WASD or arrows | IJKL | Left stick or D-pad | Virtual stick |
| Fire (hold for autofire) | Space or J | Right Shift or Numpad 0 | A | FIRE |
| Charge the AI Beam (hold, release to fire) | C or L | Slash or Numpad 2 | X or right bumper/trigger | BEAM |
| B: kit special (Playbook Strike, launch the pod, buy) | Left Shift or K | Enter or Numpad 1 | B | B |
| Pause | Esc or P | | Start | II |
| Tool call: pick a tool | Move + fire, or 1 / 2 / 3 | Move + fire | Stick + A | Tap it |
| End the run (while paused) | Q | | B | END RUN |
| Music / sound effects | M / N | | | |

- **Two players:** Player 2 presses fire to join at any time. J, K and L act for Player 1 only until Player 2 joins.
- Gamepads (any standard mapping) hot-plug. Keys can be remapped in the admin menu.

### Modes

- **Booth Run:** about 5 minutes: Stage 1 (three tool calls), a Debrief question, then Stage 4 (three tool calls, plus any second tries), two Debrief questions and the report.
- **Full Run:** stages 1 to 6, with a mid-boss in stages 2 to 6, two tool calls per stage and a Debrief after every stage.
- In every mode and difficulty (Booth difficulty too) the tool calls, the second tries, the Debrief and the end report stay; Booth difficulty only makes the shooting gentler.

### Weapon kits

Each stage hands you a kit with its own rules:

| Kit | Stages | How it works |
| --- | --- | --- |
| Wingman | 1, 5 | P items raise your shot level and enroll up to 4 helpers; B fires a Playbook Strike that clears bullets and small enemies. |
| Meter | 2 | Capsules move a highlight along an upgrade meter; B buys the highlighted upgrade. No bomb and no charge. |
| Uptime | 3 | An uptime bar replaces lives; shoot a POW to cycle Shotgun, 3-Way, Auto and Shell. |
| Pod | 4 | Crystals summon the Operator Pod and level it up: Basic Install, Full Lifecycle, Auto Pilot. B launches it and calls it back. |
| Full Stack | 6 | Everything you've learned, working together: pod, crystals, bits, missiles, the AI Beam and the meter. |

## 📸 Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/title.webp" alt="Title screen of the Red Hat edition, with the Red Hat logo in the corner"></td>
    <td width="50%"><img src="docs/screenshots/title-general-edition.webp" alt="Title screen of the general edition, with the words Open Source Arcade in place of the logo"></td>
  </tr>
  <tr>
    <td align="center">Red Hat edition</td>
    <td align="center">General edition</td>
  </tr>
</table>

## Two editions

Two editions come from the same code. `src/edition.ts` holds the switch, and the build fails if a logo file ends up in the general edition.

| File | Edition | Build | What's different |
| --- | --- | --- | --- |
| `dist/operator-force.html` | Red Hat edition | `npm run build` | Shows the official Red Hat logo and Red Hat product icons. |
| `dist/operator-force-open.html` | General edition | `npm run build:open` | The arcade's name in type instead of the Red Hat logo, and no product icons. Product names in the copy and the fedora art stay. |

`npm run build:both` builds both.

## 🏟️ Booth setup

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

### High scores

- Scores live in local storage (`of.scores.v1`), one table per mode, with names limited to 3 to 10 characters of A to Z, 0 to 9, space and dash.
- **Export**: admin, "Export scores (JSON)" downloads `operator-force-scores-YYYY-MM-DD.json`.
- **Import**: admin, "Import scores (JSON)" merges a previously exported file. Files over the size cap, malformed records and records whose checksum does not match are rejected. The checksum is tamper-evident, not tamper-proof.
- **Reset**: admin, "Reset scores", then type `RESET`.
- To collect scores from several booth machines, export from each and import them all into one machine.

## Run it, build it, test it

To play, open `dist/operator-force.html` (or `dist/operator-force-open.html`) in a browser.

Requirements to build: Node 22 or newer, and a local Chrome for tests.

```bash
npm install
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
- `npm run lint:security`: ESLint with security rules plus bans on eval, string timers, `innerHTML`-style sinks and network APIs.
- `npm run audit`: npm dependency audit.
- CI runs everything above on every pull request and every push to main: both builds (and a check that the committed `dist/` files match), the unit tests, the full Playwright suite in headless Chrome (split into parallel jobs, plus the embedded GLB check with the test model), the security lint and the audit. CodeQL, a gitleaks secret scan and a dependency review run alongside, and an OWASP ZAP scan of the built game runs on pushes to main and weekly.
- See `SECURITY_REVIEW.md` for the OWASP-based review and `docs/AUDIO.md` for the audio design.

### Editing text and questions

All player-facing copy (titles, stage names, product cards, Debrief questions, HUD labels, admin labels) is in `src/content/content.json`. Edit it, then run `npm run build`. The build fails if the file contains a URL-scheme string. Tool call threats and the products they offer are in `threats` and `products`; the first tool of each threat is the right one, and every wrong one needs its own why line. Keep product names accurate; note that Insights now appears as "Red Hat Lightspeed (formerly Insights)". Product facts were last checked against official Red Hat pages on 2026-12-16; [`docs/facts.md`](docs/facts.md) lists each claim with its source. That was a documentation check, not a Red Hat SA review, so an SA review is still welcome before booth use. When you change a product claim, update `docs/facts.md` too.

### Adding a GLB model (optional)

Every model is procedural by default. To replace one with an authored model:

1. Put the file in `src/assets/models/<key>.glb`. The key is the model name in the game. Examples: `player`, `player2`, `drone`, `gunship`, `courier`, `platform`, `pickup-P`, `pickup-B`, `pickup-gold`, stage-specific keys such as `s2-turret`, `s4-vm`, `s5-gunship`, `s6-orb`. Search the source for `defineModel('` to see every key.
2. Conventions: the model's nose points along -Z, it is centred automatically and scaled to the same on-screen size as the model it replaces. Textures must be embedded in the GLB (no external files).
3. List the file, its author and licence in `LICENSES.json` under `models`.
4. Run `npm run build`. The GLB loader is only compiled in when at least one `.glb` is present, so the file grows only when you use it.
5. Optional check: `GLB_TEST=1 npx playwright test tests/glb.spec.ts`.

Bosses are assembled from several parts and cannot be replaced by a single GLB.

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

## 🤝 Contribute

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) first: small pull requests, one idea each, and both editions kept working.

**Help wanted:**

- GLB models for enemies
- Debrief questions
- A new weapon kit
- Accessibility options

**Found a bug?** Open an issue on GitHub with the stage and kit, what you did, what you expected and what happened, plus your browser, input device and which edition. A screenshot helps.

## Part of the Red Hat Arcade Remix

Operator Force is one of the games in the [Red Hat Arcade Remix](https://befields.github.io/arcade-remix/), a collection of small games that run in the browser. The arcade's source is at [github.com/befields/arcade-remix](https://github.com/befields/arcade-remix).

## Licence and credits

The code, original art, models, music, sound effects and text are licensed under the Apache License 2.0 (see [`LICENSE`](LICENSE)); see [`CONTRIBUTING.md`](CONTRIBUTING.md) to help. Not covered:

- the official Red Hat logo and Red Hat product icons in `src/assets/` (Red Hat trademarks);
- the Red Hat fonts (SIL Open Font License 1.1);
- three.js and the other packages listed in [`LICENSES.json`](LICENSES.json), under their own licences.

The Red Hat logo and product icons are official Red Hat brand assets used unmodified; the general edition leaves them all out. Fonts are Red Hat Display and Red Hat Mono (SIL Open Font License). All music and sound effects are synthesized in code.
