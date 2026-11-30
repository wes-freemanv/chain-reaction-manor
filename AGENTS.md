# AGENTS.md

> Lean enforcement file for any AI agent working in this repository. Read this file **first**, every session, before any other action. Cross-tool standard (Cursor, Aider, Codex, Claude, etc.). Claude users: `CLAUDE.md` points here.

This project follows the [`make-game`](https://github.com/OpusGameLabs/game-creator) pipeline. Do not improvise process — follow the rules below.

## Project overview

- **Title:** Chain Reaction Manor
- **Pitch:** Make a simple thing happen in the most delightful way you can. A deterministic 2.5D physics puzzler about building Rube Goldberg machines in a dead inventor's mansion, scored separately on engineer's **Elegance** and showman's **Spectacle**.
- **Genre / type:** 2.5D physics construction puzzler (v1 = "The Garage" vertical slice, 8–10 levels)
- **Engine:** Three.js 0.187.0 (rendering) + Rapier 3D 0.21.0 deterministic WASM build (`@dimforge/rapier3d-deterministic-compat`), bundled with Vite 8
- **Language:** TypeScript 6.0 (strict). Held below 6.1 for typescript-eslint; see `docs/tech.md`.
- **Target platform:** Browser (itch.io, modern desktop browsers) and desktop via Electron (Steam)

## Hard gate: no code before plan

If `docs/gameplan.md` does not exist in this repo, you are in the **idea phase** — do **not** create source files, run engine scaffolders, or install dependencies. Your only job is to walk the user through the idea-phase clarifying-questions checklist (gameplay loop, art style, controls/scope, engine/stack — see `make-game` skill `phase-pipelines/idea.md`) and produce `docs/gameplan.md`, `docs/tech.md`, and `docs/architectural-decisions/0001-engine-and-stack.md`. A detailed-sounding initial prompt is **not** a substitute for the checklist; ask every item even if the user "seems clear."

## Mandatory: run the make-game skill

Every session in this directory **must** run the `make-game` skill's session-start sub-pipeline before any other work. The skill enforces phase awareness, doc continuity, milestone discipline, and the live-iterate verification loop.

If the skill is not installed in your environment:

```
npx skills add opusgamelabs/game-creator --skill make-game -p -y
```

If the skill cannot be installed (e.g. unsupported agent tool), apply the rules in this file manually and tell the user the skill is missing.

## Source-of-truth files

These docs are the agreed state of the project. Read them at session start; do **not** unilaterally edit them — propose changes and get user confirmation first.

- `docs/STATE.md` — last session handoff. Read first, every session.
- `docs/gameplan.md` — game definition (loop, rules, art, audio, anti-goals).
- `docs/tech.md` — stack, tooling, conventions.
- `docs/milestones/` — feature work breakdown with acceptance criteria.
- `docs/architectural-decisions/` — locked top-level decisions (engine, language, art-style, state-machine pattern, etc.).
- `docs/backlog.md` — everything deferred. Nothing the user mentions gets silently dropped; append it here.

## Architecture rules

Full detail and rationale: `docs/tech.md` → "Architecture (core rules)" and "Rapier package choice and determinism notes", plus ADR-0001.

- **Sim/render split.** `src/sim/` owns Rapier and all game-rule state and **never imports `three`**. `src/render/` reads sim snapshots and interpolates between the last two steps. Nothing outside `sim/` mutates sim state.
- **Fixed 120 Hz step.** `SIM_DT = 1/120` from `src/sim/constants.ts`, run by an accumulator loop. No variable dt anywhere in `sim/`.
- **No ambient nondeterminism in `sim/`.** `Math.random`, `Date.now` and `performance.now` are forbidden. So are transcendental `Math.*` functions (`sin`, `cos`, `atan2`, `exp`, …) for any value that feeds the sim, because they differ across JS engines. Use the seeded PRNG and deterministic angle tables.
- **Deterministic ordering.** Create, add, remove and iterate bodies in a stable order (sorted by part ID), never in `Map`/`Set` insertion order driven by user-interaction timing.
- **Rapier version is frozen.** `three` and `@dimforge/rapier3d-deterministic-compat` are pinned to exact versions. Bumping Rapier breaks replay codes and golden hashes, so it needs an ADR.
- **Reset rebuilds from the part list**, not from a physics-world restore. The timeline scrubber uses `world.takeSnapshot()` keyframes.
- **Event bus.** The sim emits events (`contact`, `goalHit`, `chainLink`, `nearMiss`, `runEnded`). Render, audio and UI subscribe.
- **Input abstraction.** Mouse/keyboard and gamepad map to semantic actions. Gameplay code only sees actions.
- **Constants.** Tuning numbers live in `src/sim/constants.ts` (SCREAMING_SNAKE). No magic numbers in sim logic.
- **Integer build state.** Part specs use integer millimetres and integer degrees, and rotations come from the generated angle table. No floats or trig in the serializable build.
- **Headless game core.** `src/game/` (mode FSM, build state, `Game`) has no DOM and no three, so the whole Build → Run → Reset loop is unit-testable in Node. Input produces `Action`s (`src/core/actions.ts`), and `main.ts` routes pan/zoom to the camera and everything else to `Game.dispatch`.
- **File-per-part.** Each part type is `src/sim/parts/<part>.ts` + `src/render/parts/<part>.ts` + an inventory entry.
- **`window.render_game_to_text()`** returns a JSON snapshot of game state for agent inspection (dev builds only).
- **`window.advanceTime(ms)`** steps the sim deterministically by `round(ms / 1000 / SIM_DT)` fixed steps (dev builds only).

## Stack-specific commands

- **Dev server:** `npm run dev` (Vite, http://localhost:5173)
- **Type check:** `npm run typecheck`
- **Build:** `npm run build` (`tsc && vite build`; the >500 kB chunk warning comes from Rapier's embedded WASM and is expected)
- **Gameplay browser test:** `npm run test:browser` with the dev server running (Build → Run → Reset via real mouse/keyboard events, tray counts).
- **Boot smoke test:** `CHROME_PATH=<chrome binary> npm run smoke` with the dev server running. Fails on any console error. On the dev machine, `CHROME_PATH=~/.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell`.
- **Tests:** `npm test` (`node --test`: unit, Node determinism and lint-rule tests)
- **Cross-browser determinism:** `npm run test:determinism` (Chromium) / `npm run test:determinism:firefox` with the dev server running. For a manual check in any browser, open `/tests/browser/determinism.html`, which shows ✓/✗ against the golden hash
- **Golden hash:** `npm run golden:update`. Only regenerate it deliberately: a changed golden means replay codes break.
- **Lint / format:** `npm run lint`, `npm run format` / `npm run format:check`

## Live iterate (after every code change)

After any meaningful code change in the development phase:

1. Confirm dev server is live; check console — must be error-free.
2. Call `render_game_to_text()` and verify state matches the change.
3. For time-dependent changes, step with `advanceTime(ms)` and re-read.
4. If visual, take a screenshot; save under `output/iterate/`.
5. Smoke-check adjacent state for regressions.
6. Hand back to the user with a one-line verdict and one focused question.

A change is **not done** until this loop has run.

## Append vs spawn a new milestone

When new work surfaces:

- **Append** an AC to the current milestone if the work is in-scope refinement.
- **Spawn** a new milestone if the work is out of scope but related; use `Depends on:` to capture ordering.
- **Inline** trivial fixes (typos, one-liners) on the current milestone.

When in doubt, prefer spawning. Do not bloat milestones.

## Minimum-viable doc mode

If the user pushes back on documentation overhead, downgrade — do **not** skip:

- One-line milestone entry (title + AC) is acceptable.
- `docs/STATE.md` updates remain mandatory.
- `docs/gameplan.md` and `docs/tech.md` must exist.
- Engine / language / stack ADRs cannot be skipped.

## What to do if `make-game` isn't loaded

If the skill is missing or didn't trigger this session:

1. Stop. Do not start coding.
2. Read this file in full.
3. Read `docs/STATE.md`, then `docs/gameplan.md`, then `docs/tech.md`.
4. Identify the current phase and the open milestone.
5. Tell the user the skill isn't loaded and recommend they install it.
6. If proceeding without the skill, apply the rules above manually and update `docs/STATE.md` at the end of the session.

## Last regenerated

2026-11-29 by Claude / make-game scaffold; updated during milestone 01 (TS 6, test/lint commands). Regenerate when the engine, primary commands, or architecture rules change. The doc-drift audit will flag staleness.
