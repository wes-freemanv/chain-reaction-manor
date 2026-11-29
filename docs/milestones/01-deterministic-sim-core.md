# Milestone 01: Sim core runs deterministically on the 2.5D plane

## Status

planned

## Objective

Prove the load-bearing claim of ADR-0001: a fixed test machine produces a **bit-identical** physics state in Node, headless Chromium (Electron's runtime) and Firefox. The machine is a ball that rolls off a ledge, down a ramp and into a row of dominoes, with every dynamic body locked to the board plane. Replay codes, the Robustness seal, the scrubber and future leaderboards all depend on this, so it comes before any gameplay. If the hashes diverge across runtimes, we find out now, while switching to the ADR-0001 fallback (a custom XPBD solver) is still cheap.

## Scope

- **Tooling:** ESLint (flat config) + Prettier, with `npm run lint` and `npm test` (`node --test`) scripts.
- **Determinism lint rules for `src/sim/**`:**
  - no `Math.random`, `Date.now` or `performance.now`
  - no `Math.sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `exp`, `log` or `pow`
  - no imports from `three`
- **Seeded PRNG:** `src/sim/prng.ts` (sfc32, 32-bit integer math only).
- **Deterministic angles:** `src/sim/angles.ts` with a committed table of the Z-rotation quaternions for every whole degree 0–359. The values are written as literals, generated once by `scripts/gen-angle-table.mjs`, and no trig runs at runtime. Part rotation is stored as an integer degree index.
- **World builder:** `src/sim/build-world.ts` turns `buildWorld(partList)` into a Rapier world.
  - Parts are sorted by ID before creation.
  - Dynamic bodies use `setEnabledTranslations(true, true, false)` and `setEnabledRotations(false, false, true)`.
  - Test primitives only: `ball`, `box` (plank/domino) and `static-box` (ledge/floor).
- **Fixture machine:** `src/sim/fixtures/domino-run.ts` holds the ball/ledge/ramp/five-domino test build.
- **State hash:** `src/sim/hash.ts` computes the SHA-256 (WebCrypto `crypto.subtle`, available in Node and browsers) of `world.takeSnapshot()`. The golden value lives in `tests/golden/domino-run.json` and covers steps 120, 600 and 1200.
- **Render interpolation:** `src/render/` keeps the previous and current body transforms and blends them by the loop's leftover-time fraction. The fixture is rendered as simple meshes.
- **Dev hooks:**
  - `render_game_to_text()` reports each body's ID, position and rotation, the step count and the current hash.
  - The R key (dev-only) rebuilds the world from the part list.
- **Cross-browser runner:** `scripts/determinism-browser.mjs` runs the fixture in Chromium (CDP) and Firefox (WebDriver BiDi) and compares against the golden hash. Firefox is downloaded with `@puppeteer/browsers` into `~/.cache`.

## Out of scope

- The event bus and sim events. Nothing would consume them yet, so they wait for milestone 02.
- Placing parts, the input layer and the Build ⇄ Run state machine (milestone 02).
- The real part catalog, materials, goals and levels (a later milestone).
- Timeline-scrubber snapshot keyframes and slow-mo (a later milestone).
- The Robustness Web Worker (the scoring milestone). Worker determinism gets proven there.
- Safari / WebKit determinism. No Mac is available, so it's in `docs/backlog.md` as an open question.
- Visual polish: post-processing and the warm-workshop look (the `/design-game` milestone).

## Dependencies

- **Depends on:** ADR-0001; the scaffold (done 2026-11-29).
- **Blocks:** milestone 02, and everything that relies on deterministic replays.

## Acceptance criteria

> Every checkable AC references its test. Write each test first and watch it fail for the right reason before implementing.

- [ ] The PRNG gives an identical sequence for the same seed, a different sequence for a different seed, and known first outputs for seed 42 — test: `tests/unit/prng.test.ts::sfc32 is reproducible`
- [ ] The angle table has 360 entries. Each quaternion is normalized to 1e-12, and entries 0/90/180/270 are exact — test: `tests/unit/angles.test.ts::angle table is exact and normalized`
- [ ] After 1,200 steps of the fixture, every dynamic body has z = 0 and zero X/Y rotation — test: `tests/determinism/plane-lock.test.ts::bodies stay on the board plane`
- [ ] Building the fixture with its part list shuffled gives the same hash as building it sorted — test: `tests/determinism/golden.test.ts::creation order is independent of input order`
- [ ] The Node hashes at steps 120, 600 and 1200 match `tests/golden/domino-run.json`, and match again after a rebuild in the same process — test: `tests/determinism/golden.test.ts::matches golden hash in Node`
- [ ] Headless Chromium hashes match the golden file — test: `scripts/determinism-browser.mjs --browser chromium`
- [ ] Headless Firefox hashes match the golden file — test: `scripts/determinism-browser.mjs --browser firefox`
- [ ] `npm run lint` fails on a planted `Math.random()` and a planted `import 'three'` in a sim fixture file, and passes on the real `src/sim/` — test: `tests/lint/sim-rules.test.ts::sim determinism rules fire`
- [ ] In the dev build, the R key rebuilds, and the end-of-run hash shown by `render_game_to_text()` equals the golden step-1200 hash — test: `scripts/smoke-boot.mjs` (extended)
- [ ] Motion looks smooth at 60 Hz and above, with no stutter or jitter from interpolation — verified by user playtest

## Exit condition

User runs `npm test` and `npm run test:determinism` and both pass. Then the user opens `npm run dev`, watches the ball roll down the ramp and topple the dominoes with every body staying on the board plane, and presses R: the identical run replays, and the end-of-run hash matches the golden hash.

## Test plan

- **Red first:** write every test above before any implementation. Confirm each one fails for the right reason (a missing module or hash mismatch, not a syntax error).
- **Golden bootstrap:** the first passing Node run *generates* `tests/golden/domino-run.json` via `npm run golden:update`. A human reviews it and commits it, and after that it is only changed deliberately. Changing it later means the sim changed, and replay codes break.
- **Commands:**
  - `npm test` runs unit, Node determinism and lint-rule tests.
  - `npm run test:determinism` runs the Chromium and Firefox runner (it needs `npm run dev` running).
  - `npm run smoke` runs the boot smoke test.
- **Manual playtest:** open the dev build at 60 Hz, then (if available) on a 120/144 Hz display. Check that the motion is smooth, and that R replays the same run.

## Notes

- **Node runs the `.ts` tests directly** (type stripping, Node 26). Imports inside `src/sim/` must therefore use explicit `.ts` extensions, which `tsconfig` already allows via `allowImportingTsExtensions`. The current scaffold imports (`'./constants'`) need updating.
- **Firefox automation:** current Firefox exposes WebDriver BiDi over `--remote-debugging-port`, because CDP was removed. There's no system `unzip`, but Firefox ships as a tar archive, which `tar` handles.
- **Hashing:** `takeSnapshot()` serializes the whole world, so the hash covers positions, velocities, sleeping state and contact caches. That is stricter than hashing positions alone, and that's what we want.
- **If the hashes diverge across browsers:** stop and record the evidence (which step first differs, which runtime). Bring it to the user before attempting any workaround. That outcome would trigger the ADR-0001 fallback discussion.
