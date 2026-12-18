<div align="center">

<img src="docs/screenshots/title.webp" alt="Operator Force title screen: OPERATOR FORCE in red and white over a night city of glowing towers, the line Take back hybrid infrastructure from The Sprawl, What you'll learn and How to play, two fighter jets and Press fire to start" width="800">

# Operator Force

**A 3D arcade shooter where the best weapon is knowing which Red Hat product fixes the problem.**

[![Play in your browser](https://img.shields.io/badge/play-in_your_browser-ee0000)](https://befields.github.io/arcade-remix/#play=operator-force)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![One HTML file](https://img.shields.io/badge/one-HTML_file-555)](dist/operator-force.html)
[![Works offline](https://img.shields.io/badge/works-offline-2e7d32)](#run-build-test)

### [▶ Play now](https://befields.github.io/arcade-remix/#play=operator-force)

</div>

## What it is

The Sprawl has taken over hybrid infrastructure, from edge devices to the data center to the cloud. Fly Hatbot (and Silver, if a friend grabs the second keyboard spot) through six stages and blast your way back. When a threat shows up, play stops for a **tool call**: pick the product that fixes it, and the right one clears the wave. Pick wrong and a card tells you why it falls short, and the threat comes back for a second try.

## What you'll learn

- Which Red Hat product fits a real problem: edge fleets, unpatched servers, scattered clusters, old VMs, unsigned images, unmanaged AI.
- How to tell near misses apart: Satellite or Edge Manager? Trusted Artifact Signer or Advanced Cluster Security?
- What Edge Manager, Ansible Automation Platform, Satellite, kernel live patching, Lightspeed, Advanced Cluster Management, OpenShift Virtualization, Service Mesh, OpenShift AI and more do, in a line each.
- Where each product's documentation lives, so you can go deeper.

Every stage's problem and tools: [`docs/playing.md`](docs/playing.md). Every product claim has its source in [`docs/facts.md`](docs/facts.md).

## How to play

| Do this | Player 1 | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Move | WASD or arrows | IJKL | Left stick or D-pad | Virtual stick |
| Fire (hold for autofire) | Space or J | Right Shift or Numpad 0 | A | FIRE |
| Charge the AI Beam | Hold C or L | Hold Slash or Numpad 2 | X or right bumper | BEAM |
| Kit special (B) | Left Shift or K | Enter or Numpad 1 | B | B |
| Pick a tool in a tool call | 1 / 2 / 3, or move + fire | Move + fire | Stick + A | Tap it |
| Pause / end the run while paused | Esc or P / Q | | Start / B | II / END RUN |

**The goal:** survive each stage, beat its boss and get every tool call right. Player 2 presses fire to join at any time. **Modes:** a **Booth Run** is about 5 minutes (stages 1 and 4); the **Full Run** is all six stages, with a Debrief quiz after each. **Attract mode:** after 20 s idle on the title the game plays itself for about 40 s (`DEMO PLAY` label), then returns to the title; any key, click, tap or pad press ends it. `?demo=1` starts it after 2 s and loops it (muted), `?demo=1&label=0` hides the label. Weapon kits, booth setup and high scores: [`docs/playing.md`](docs/playing.md).

## Screenshots

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/gameplay.webp" alt="Stage 1, Edge Skies: Hatbot's jet fires up a scrolling night city toward enemies at the top, with the Wingman Kit loadout, score and lives on the left and the stage name and controls on the right"><br><sub>Stage 1: Edge Skies</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/learning.webp" alt="A tool call after a wrong pick: hundreds of small devices must join one fleet; Advanced Cluster Management is marked wrong, Red Hat Edge Manager is marked right, and the card says why and that the threat comes back later"><br><sub>A wrong pick says why, and the threat comes back</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/results.webp" alt="The end report, Game over: the final score, tool calls right first time and fixed in the end, and three You can now lines"><br><sub>The end report: what you can now do</sub></td>
  </tr>
</table>

## Editions

The Red Hat edition (`dist/operator-force.html`) shows the official Red Hat logo and Red Hat product icons; the general edition (`dist/operator-force-open.html`) has none.

## Run, build, test

Open `dist/operator-force.html` in a browser to play: no server, no network. To change it, edit `src/` and rebuild:

```bash
npm ci
npm run build:both     # type-check, build and audit both editions -> dist/
npm run test:unit      # kit rules, scores, settings and the learning rules
npm run test:e2e       # the full Playwright suite against the built files
npm run lint:security  # ESLint with security rules
npm run dev            # live dev server
```

What each test covers, editing the text and questions, adding a GLB model and how it's made: [`docs/development.md`](docs/development.md). To help, read [`CONTRIBUTING.md`](CONTRIBUTING.md); to report a security problem, see [`SECURITY.md`](SECURITY.md).

## Part of the Arcade Remix

One of the games in the [Red Hat Arcade Remix](https://befields.github.io/arcade-remix/): small open source games about Red Hat and open source tech that you play in the browser.

## Credits and license

Created by Benny Fields, with the help of AI tools.

Apache License 2.0 for the code and original content: the code, original art, models, music, sound effects and text (see [`LICENSE`](LICENSE)). Every model is built in code and all music and sound effects are synthesized in code. These keep their own terms:

- the official Red Hat logo and Red Hat product icons in `src/assets/` (Red Hat trademarks, used unmodified), in the Red Hat edition only;
- the Red Hat Display and Red Hat Mono fonts (SIL Open Font License 1.1);
- three.js and the other packages listed in [`LICENSES.json`](LICENSES.json), under their own licences.
