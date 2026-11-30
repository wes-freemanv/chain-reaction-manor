# Milestone 01: Sim core runs deterministically on the 2.5D plane

## Status

in-progress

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
- **Fixture machine:** `src/sim/fixtures/domino-run.ts` holds the ball/ramp/five-domino test build (plus floor and back wall).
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

- [x] The PRNG gives an identical sequence for the same seed, a different sequence for a different seed, and known first outputs for seed 42 — test: `tests/unit/prng.test.ts::sfc32 is reproducible`
- [x] The angle table has 360 entries. Each quaternion is normalized to 1e-12, and entries 0/90/180/270 are exact — test: `tests/unit/angles.test.ts::angle table is exact and normalized`
- [x] After 1,200 steps of the fixture, every dynamic body has z = 0 and zero X/Y rotation — test: `tests/determinism/plane-lock.test.ts::bodies stay on the board plane`
- [x] Building the fixture with its part list shuffled gives the same hash as building it sorted — test: `tests/determinism/golden.test.ts::creation order is independent of input order`
- [x] The Node hashes at steps 120, 600 and 1200 match `tests/golden/domino-run.json`, and match again after a rebuild in the same process — test: `tests/determinism/golden.test.ts::matches golden hash in Node`
- [x] Headless Chromium hashes match the golden file — test: `scripts/determinism-browser.mjs --browser chromium`
- [ ] Firefox hashes match the golden file — verified by user: open the standalone `output/determinism-check.html` (built by `npm run build:determinism-check`; it works from `file://` with no server) in Firefox on another device and confirm **✓ PASS**. (User decision 2026-11-29: the automated run is blocked by dev-machine RAM, see the progress log. The automated runner `npm run test:determinism:firefox` stays available for machines with enough memory.)
- [x] `npm run lint` fails on a planted `Math.random()` and a planted `import 'three'` in a sim fixture file, and passes on the real `src/sim/` — test: `tests/lint/sim-rules.test.ts::sim determinism rules fire`
- [x] In the dev build, the R key rebuilds, and the end-of-run hash shown by `render_game_to_text()` equals the golden step-1200 hash — test: `scripts/smoke-boot.mjs` (extended)
- [x] Motion looks smooth at 60 Hz and above, with no stutter or jitter from interpolation — verified by user playtest (2026-11-29: smooth once the page finished loading; a brief hitch during initial load is attributed to shader compilation and dev-mode module loading on the Chromebook. Warm-up work is in the backlog.)

## Exit condition

User runs `npm test` and `npm run test:determinism` (Chromium) and both pass, and opens the determinism page in Firefox and sees **✓ PASS**. Then the user opens `npm run dev`, watches the ball roll down the ramp and topple the dominoes with every body staying on the board plane, and presses R: the identical run replays, and the end-of-run hash matches the golden hash.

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

### Progress log (2026-11-29)

- **TypeScript 7 → 6.0.3** (user decision): typescript-eslint 8.74 supports only TS < 6.1, and TS 7 ships no JS API. Oxlint was rejected because its binary crashes on this CPU ("Illegal instruction"). See `docs/tech.md`.
- **Units:** part specs use integer **millimetres** (not grid cells) so snap-off placement in milestone 02 still serializes exactly. Grid = 100 mm.
- **Lint-rule test was green on its first run:** the ESLint config was written as tooling just before the test. The test still proves the rules fire (it plants violations), but the red phase was skipped for that one AC.
- **Golden hash** (Rapier 0.21.0): step 1200 = `6c5173a64abe017a608190b7455d47a71dce7a448a82a73bb9d13a642b3fcc36`. Regenerating it twice gave identical output.
- **Chromium (HeadlessChrome 158) matches the golden hash** at steps 120, 600 and 1200.
- **Smoke-test fix:** the first version of the R-rebuild check expected step < 10 right after R, but the real-time loop keeps stepping between CDP round-trips. It now checks that the step count drops from at least 1200 to below 1200. The behavior under test is unchanged.
- **Firefox AC blocked by dev-machine capacity, not by determinism.** Firefox 161 (official build, `~/.cache/firefox-release`) starts headless but takes 19–59 s to open WebDriver BiDi. It then never answers `session.new` (no reply in 6 min, no remote-agent trace output). Sampling during startup showed ~200 MB available RAM, load average 8–12 on 2 cores and no swap, with Firefox stuck around 160 MB resident: it is starved. No Firefox hash was ever produced, so there is no evidence either way about Firefox determinism. The runner now reports `ERROR` (no verdict) separately from `FAIL` (hash mismatch).
- **Self-reporting determinism page:** `tests/browser/determinism.html` now runs on load and shows ✓/✗ per checkpoint. It falls back to a pure-JS SHA-256 (`tests/browser/sha256.ts`, verified against WebCrypto in `tests/unit/sha256.test.ts`) on non-secure origins such as a LAN IP, where `crypto.subtle` is unavailable.
- **Runner fixes:** startup waits raised (Chromium 60 s, Firefox 120 s). Browser profiles moved from `/tmp` (RAM-backed tmpfs here) to `~/.cache/crm-browser-profiles`, because runs killed by `timeout` had leaked ~115 MB of profiles into RAM. That leak was what made Chromium briefly fail to start.
- `npm run test:determinism` = Chromium. `npm run test:determinism:firefox` = Firefox (needs a machine with more free RAM).
- **Standalone check file:** `npm run build:determinism-check` writes `output/determinism-check.html` (4.2 MB, everything inlined). It was verified from `file://` in headless Chromium: ✓ PASS. This replaced the LAN-URL instructions, which needed port forwarding and the Chromebook's real IP.
