# Tech stack

> Versions pinned at scaffold on 2026-11-29 from npm and the official docs. **three and Rapier are pinned to exact versions (no `^`).** Rapier only guarantees determinism for the *same* version, so upgrading Rapier invalidates replay codes and golden hashes. Treat any Rapier bump as an ADR-level decision.

## Engine / runtime

- **Engine:** Three.js 0.187.0 (rendering) + Rapier 3D 0.21.0, deterministic WASM build (physics).
- **Language(s):** TypeScript (strict mode)
- **Target platforms:** Web (itch.io, any modern desktop browser) and desktop (Windows/macOS/Linux via Electron, aimed at Steam)

## Libraries / frameworks

| Library | Version | Purpose |
|---------|---------|---------|
| three | 0.187.0 (exact; `@types/three` 0.187.0) | Rendering: scene, PBR materials, shadows, camera, instancing |
| three/examples postprocessing (EffectComposer) or `postprocessing` | pin when added (polish milestone) | Bloom, depth of field, vignette, SMAA for the warm workshop look |
| @dimforge/rapier3d-deterministic-compat | 0.21.0 (exact) | Fixed-step physics with cross-platform determinism. Bodies locked to the 2.5D plane via enabled translations/rotations |
| vite | ^8.4.0 | Dev server and bundler (scaffolded with `create-vite@9.4.0 --template vanilla-ts`) |
| typescript | ~6.0.3 | Type checking (`tsc --noEmit`), `strict: true`. Downgraded from the scaffold's 7.0 on 2026-11-29 because typescript-eslint supports only TS < 6.1 and TS 7 has no JS API. Revisit when typescript-eslint supports TS 7. |
| eslint + @eslint/js + typescript-eslint | 10.16.0 / 10.0.1 / 8.74.0 | Linting, including the `src/sim/` determinism rules in `eslint.config.js` |
| prettier + eslint-config-prettier | 3.10.1 / 10.1.9 | Formatting (single quotes, width 100) |
| electron + electron-builder (or Electron Forge) | pin when added (desktop milestone) | Desktop wrapper for Steam builds. Bundled Chromium gives one consistent WebGL/WASM runtime |
| steamworks.js | later milestone | Steam achievements/overlay (post-v1 core) |
| Web Audio API (built-in) | n/a | Procedural, physics-driven SFX and music. No audio files |
| Gamepad API (built-in) | n/a | Controller input, polled each frame |

## Tooling

- **Package manager:** npm
- **Build:** Vite (web). Electron packaging wraps the Vite `dist/` output.
- **Testing:**
  - `node --test` for pure-logic unit tests (scoring, replay-code encode/decode, energy accounting, seeded PRNG, level schema).
  - Headless **determinism tests**: run a recorded build for N steps and compare a hash of all body states against a golden hash. Run in Node and in browser.
  - Browser gameplay and visual-regression tests via `scripts/browser-test.mjs` (Chrome DevTools protocol, per `/qa-game`), driven through the `render_game_to_text()` / `advanceTime()` hooks.
- **Gameplay browser tests:** `npm run test:browser` runs `tests/browser/build-run-reset.mjs` (Build → Run → Reset, tray, goals) and `tests/browser/editor.mjs` (author a level in the editor, Save it, play it). Both drive real CDP mouse/key events and need `npm run dev` running.
- **Level editor (milestone 06):** `?editor` (or `#editor` on hosted builds). Levels are `src/levels/<id>.level.json` (`src/levels/level-io.ts`: `serializeLevel` / `parseLevel`), registered by `src/levels/json-levels.ts` (Vite `import.meta.glob`). The dev server's `POST /__levels/save` (a dev-only plugin in `vite.config.ts`) validates and writes them.
- **Boot smoke test:** `CHROME_PATH=<chrome> npm run smoke` (`scripts/smoke-boot.mjs`, dependency-free CDP client using Node's built-in WebSocket). Needs `npm run dev` running. It fails on any console error, uncaught exception, missing test hooks, or if `advanceTime(1000)` doesn't step 120 sim steps. It writes `output/iterate/boot.png`. On the dev machine (a ChromeOS Linux container with no system Chrome), use Chrome for Testing's headless shell at `~/.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell`.
- **Linting / formatting:** `npm run lint` (ESLint flat config) and `npm run format` / `format:check` (Prettier). `src/sim/**` bans `Math.random`, every non-exactly-specified `Math.*` function (trig, exp/log/pow, hypot, cbrt), the `**` operator, `Date`, `performance`, `requestAnimationFrame`, `crypto.getRandomValues`/`randomUUID`, and imports of `three` or presentation code. Oxlint was evaluated and rejected because its binary crashes on the dev machine's CPU ("Illegal instruction").
- **Determinism:**
  - `npm test` runs the Node golden-hash tests.
  - `npm run test:determinism` checks Chromium (CDP) and `npm run test:determinism:firefox` checks Firefox (WebDriver BiDi; needs more free RAM than the dev machine has) against `tests/golden/domino-run.json`, via `scripts/determinism-browser.mjs` and the bare runner page `tests/browser/determinism.html`. The dev server must be running.
  - `npm run golden:update` regenerates the golden file. Only do that deliberately, because it means the sim changed.
  - Firefox lives at `~/.cache/firefox-release/firefox/firefox` (override with `FIREFOX_PATH`).
- **Asset / binary storage:** No Git LFS. All models are code-built primitives and all audio is procedural.

## Architecture (core rules)

1. **Sim/render split.** `sim/` owns Rapier and all game-rule state and **never imports `three`**. `render/` reads sim snapshots and interpolates between the last two sim steps for smooth 60/120/144 Hz display.
2. **Fixed step.** Accumulator loop at **120 Hz** (`dt = 1/120`), fixed solver iterations, no variable dt anywhere in `sim/`.
3. **No ambient randomness in sim.** `Math.random`, `Date.now` and `performance.now` are forbidden in `sim/` (lint rule). All randomness (the Robustness jitter) comes from a seeded PRNG (e.g. mulberry32 / sfc32).
4. **Deterministic ordering.** Bodies and parts are created and iterated in a stable order (sorted by part ID). No iteration order depends on `Map`/`Set` insertion from user-interaction timing.
5. **Snapshots.** Reset restores the build state (part list), not the physics world, so it rebuilds deterministically. The timeline scrubber (milestone 11) **records each step's body poses** as the run plays and moves a playhead through that recording; only the frontier steps the sim. This supersedes the original keyframe-and-re-simulate plan: the sim is deterministic, so the recording is exact, and no physics state is ever restored.
6. **Headless runs.** The Robustness seal (20 jittered runs) runs in a **Web Worker** with no rendering, so the UI stays at 60 fps.
7. **Energy accounting.** Each step computes per-body energy (mgh, ½mv², ½Iω², spring ½kx²) and attributes the delta at contacts to "transfers" and "losses". This feeds the energy ribbon, the Spectacle score and the heat-shimmer VFX.
8. **Input abstraction.** Mouse/keyboard and gamepad map to one set of semantic actions (`cursorMove`, `place`, `rotateCoarse`, …). Gameplay code only sees actions, and the UI prompt glyphs follow the last-used device.
9. **Event bus.** Sim emits events (`contact`, `goalHit`, `chainLink`, `nearMiss`, `runEnded`). Render, audio and UI subscribe. Nothing outside `sim/` mutates sim state.
10. **Test hooks.** `window.render_game_to_text()` and `window.advanceTime(ms)` are exposed in dev builds for automated QA.

## Rapier package choice and determinism notes

- **Package:** `@dimforge/rapier3d-deterministic-compat`. The `-deterministic` builds are the only Rapier builds that guarantee cross-platform determinism. The plain and `-simd` builds are deterministic only on the same machine. `-compat` embeds the WASM as base64 in the JS, so Vite, Web Workers and Node all load it with no WASM plugin. The cost is a larger bundle, and Vite prints a >500 kB chunk warning, which is expected.
- **Init:** `import RAPIER from '@dimforge/rapier3d-deterministic-compat'; await RAPIER.init();` (wrapped once in `src/sim/physics.ts` → `initRapier()`).
- **From the official determinism guide:** results match across machines and browsers only with the same Rapier version and identical initial conditions. That means parameters set the same way, and bodies, colliders and joints created **and added/removed in the same order**. Hashing `world.takeSnapshot()` after N steps gives the same hash on every machine, which is the basis of the golden-hash test.
- **⚠ Transcendental functions are not deterministic across platforms.** `Math.sin`, `Math.cos`, `Math.atan2`, `Math.exp` and similar can differ between JS engines. Any sim input derived from them (part rotations, jitter angles) must come from deterministic sources instead: quantized angles from a precomputed lookup table, or a pure-JS polynomial implementation. Add this to the `sim/` lint rules alongside `Math.random`.

## Project layout (finalized at scaffold; folders are created as milestones need them)

```
chain-reaction-manor/
  docs/                 # gameplan, tech, ADRs, milestones, backlog, STATE
  src/
    core/               # event bus, typed events, semantic input actions (no three.js)
    game/               # headless game core: mode FSM, build state, Game (no three.js, no DOM)
    sim/                # Rapier world, parts, placement math, catalog, determinism (no three.js)
    render/             # Three.js scene, camera controller (fit/follow), camera-math (pure), VFX
    input/              # action mapping: mouse/keyboard + Gamepad API
    audio/              # procedural Web Audio SFX + music
    ui/                 # HUD, parts tray, timeline scrubber, medal screens, menus
    levels/             # level data (TS): garage-test, domino-run fixture, registry (?level=<id>)
    replay/             # build serialization, replay codes
    workers/            # robustness worker
    main.ts
  electron/             # desktop wrapper entry
  tests/                # node --test unit + determinism + lint tests; tests/browser/ CDP tests (cdp.mjs driver)
  scripts/              # smoke-boot.mjs (CDP boot smoke test), later browser-test.mjs
  output/               # gitignored QA output (screenshots, state dumps)
```

## Conventions

- **Code naming:** PascalCase for classes/types, camelCase for functions/vars, kebab-case for file names, SCREAMING_SNAKE for tuning constants in `src/sim/constants.ts`.
- **Units:** SI everywhere in the Rapier world (meters, kilograms, seconds). **Part specs (the serializable build state) use integer millimetres and integer degrees**, converted with `mm / 1000` (IEEE division is exact-rounded, so it's deterministic) and the angle table. 1 board grid cell = 100 mm.
- **Rotations:** integer degrees, looked up in `src/sim/angle-table.ts` (generated by `scripts/gen-angle-table.mjs`; never edit by hand).
- **State machines:** game mode FSM `Menu → LevelSelect → Build ⇄ Run → Results`. Run sub-states `Playing / Paused / Scrubbing`.
- **Asset naming:** n/a (code-built). Part definitions live in `src/sim/parts/<part-name>.ts` with a matching `src/render/parts/<part-name>.ts`.
- **File-per-part:** each part type is one sim definition + one render definition + an inventory entry.

## Out-of-scope dependencies

- **cannon-es / ammo.js / matter.js:** not deterministic across platforms. Matter is 2D-only and doesn't match the 2.5D render.
- **Game frameworks (Phaser, Babylon):** Phaser is 2D. Babylon would duplicate Three's role.
- **React/heavy UI frameworks:** the HUD is small. Use plain TS + CSS (revisit only if UI grows substantially).
- **Any backend/server:** v1 is offline. Replay codes are client-side only.
- **Tauri:** rejected for the desktop wrapper because it uses the system webview (WebKitGTK/WebView2/WKWebView), which brings varied WebGL/WASM behavior. See ADR-0001.
