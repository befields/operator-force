# Contributing to Operator Force

Thanks for helping. Small pull requests are easiest to review: one idea per pull request.

## Good ways to help

- GLB models for enemies
- Debrief questions
- A new weapon kit
- Accessibility options

## Build and test

`npm ci && npm run build` type-checks, builds `dist/operator-force.html` and audits it. See "Run, build, test" in the README and `docs/development.md`.

## Two editions

Run `npm run build:both` to rebuild both editions; `npm run build:open` makes only the general edition. Both editions must keep working: the Red Hat edition shows the official logos, the general one shows none.

## House rules

- One offline file. No network calls, no tracking, no external scripts.
- Every fact is checked against the official documentation. Add the page you checked to the pull request.
- Original art, music, levels and ideas only. No characters, art or levels from other games, and nothing generated from someone else's work.
- Keyboard, touch, light and dark modes, and Pause motion must keep working.
- Official logos and fonts are used unaltered.

## Licence

By sending a pull request you agree that your contribution is licensed under the Apache License 2.0, the same as the rest of this repository (see `LICENSE`).
