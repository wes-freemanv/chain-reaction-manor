# Session state

## Last updated

2026-11-29 by Claude (scaffold + milestone-planning session)

## Current phase

**development**

## Current milestone

[01 — Sim core runs deterministically on the 2.5D plane](milestones/01-deterministic-sim-core.md) (planned, not started). Then 02 (build/run/reset, mouse + keyboard) and 03 (gamepad).

## Last action

Planned milestones 01–03 with the user (Firefox auto-download chosen for cross-browser determinism). Added deferred items to the backlog: undo/redo, remapping, rumble, and Safari as an open question. Earlier this session: Scaffolded the project with `create-vite@9.4.0 --template vanilla-ts`. It was generated in a scratch folder and copied in, because `--overwrite` would have deleted `docs/`. Installed three 0.187.0 and `@dimforge/rapier3d-deterministic-compat` 0.21.0, both pinned exact. Wrote a minimal boot: `src/sim/` (Rapier init, 120 Hz fixed-step world), `src/render/scene.ts` (side-on camera, warm lights, placeholder workbench) and `src/main.ts` (accumulator loop plus dev-only `render_game_to_text` / `advanceTime` hooks). Boot smoke test (`npm run smoke`) passes with 0 console errors; screenshot at `output/iterate/boot.png`. Rapier also verified to load and step in plain Node. Wrote the pinned versions and determinism notes to `docs/tech.md`. Ran agents-bootstrap: `AGENTS.md` and `CLAUDE.md` written.

## Next step

Start milestone 01 via the development pipeline. First step: add ESLint/Prettier and `npm test`, then write the failing tests (PRNG, angle table, plane lock, golden hash, lint rules) before any implementation. Fix the `src/sim/` imports to use `.ts` extensions so `node --test` can run them.

## Blockers

none

## Notes for next session

- Git repo initialized on `main` with two commits: the scaffold and the AGENTS.md/CLAUDE.md bootstrap. No remote yet.
- **Low-RAM dev machine** (~2.7 GB total, ChromeOS Linux container, `/tmp` is RAM-backed tmpfs). Use `npm install --no-audit --no-fund --maxsockets=2`, since a plain install was OOM-killed once. There's no system Chrome and no `unzip`. Headless Chrome for Testing 158 lives at `~/.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell`.
- Rapier's determinism guide warns that `Math.sin`/`cos` etc. are not cross-platform deterministic. Captured in `docs/tech.md`; it matters for part rotations and Robustness jitter.
- Planned first milestones (confirm during milestone planning): (1) deterministic sim core + golden-hash cross-browser test + 2.5D plane lock; (2) build/run/reset loop with mouse+keyboard+gamepad input; (3) Garage parts and materials + first levels; (4) scoring (medals, Robustness seal, replay codes); (5) `/design-game` polish + procedural audio; (6) Electron desktop wrapper.
- The user explicitly asked for the `/design-game` pass for a smooth, visually satisfying look. It's in the backlog under Polish.
