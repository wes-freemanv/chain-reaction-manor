# Milestone 10: Solved levels award Elegance and Spectacle medals and a Robustness seal

## Status

done (2026-12-01)

## Objective

Give every level replay value, following the gameplan's core hook: **Elegance** (cheap, efficient machines) and **Spectacle** (long, varied chains) are scored separately and pull against each other, and the **Robustness seal** rewards machines that still work when nudged. The user chose this order on 2026-12-01 (milestone 09's plan listed medals next). Works stays the only medal needed to progress; the others are mastery goals, shown on the level-complete panel and the level-select cards and kept with saved progress.

## Scope

- **Part costs** (`PART_COSTS` in `src/sim/constants.ts`):

  | Part | Cost |
  |---|---|
  | domino, block | 1 |
  | plank, golf ball, ping-pong ball | 2 |
  | ball, funnel | 3 |
  | bumper, chute | 4 |

  The HUD shows the player's running cost against the level's Elegance budget.
- **Level medal targets:** level files gain an optional `"medals": { "elegance": <budget>, "spectacle": <threshold> }`, validated by `parseLevel` (positive integers) and kept by `serializeLevel`. Each Garage level gets targets:
  - Elegance budget = the cost of the cheapest known solution.
  - Spectacle threshold = a stretch above the minimal machine (first guesses, tuned in playtest, per the gameplan's open question).
- **Spectacle score** (`src/sim/spectacle.ts`, measured in the sim, so it's deterministic and read-only: the golden hash is unchanged):
  - **Chain links:** a resting dynamic part set moving by contact with a moving part (each part counts once), and a moving part's first contact with a device (bumper, chute, funnel, bell, cup).
  - **Transfer types:** distinct `from→to` category pairs among those links (e.g. `ball→domino`, `domino→domino`, `ball→bumper`).
  - **Airtime:** seconds that moving balls spend touching nothing.
  - **Score** = types × 3 + links × 1 + airtime × 2 (rounded down).
  - Near-misses (the gameplan's 4th term) are deferred to the backlog.
- **Elegance:** earned on Works when the player's total part cost ≤ the budget.
- **Robustness seal** (`src/sim/robustness.ts`, run in a Web Worker so the page stays smooth):
  - after Works, the machine is re-run 20 times headless
  - each run nudges every dynamic part and every player part by up to ±2% of its size (at least 1 mm) and ±2% in density, from a seeded PRNG with a fixed seed per level, so the verdict is deterministic
  - all 20 Work → sealed
- **Medals saved:** the progress store keeps each level's best medals (any medal once earned stays). Level-select cards show earned medals.
- **Level-complete panel:** lists Works, Elegance (cost / budget), Spectacle (score / threshold) and Robustness ("testing…", then sealed or n/20).

## Out of scope

- Near-miss detection and replay (backlog).
- The "energy sources used ≤ minimum" half of the Elegance rule: players can't add energy sources yet beyond balls, which cost more.
- Medal reveal animations and fanfares (`/design-game`, audio milestone).
- Replay codes for medal runs.

## Dependencies

- **Depends on:** milestone 09 (levels, progress, level-complete panel).
- **Blocks:** nothing.

## Acceptance criteria

- [x] Part costs sum correctly. Elegance is earned exactly when Works and cost ≤ budget. Medal targets round-trip through the level format and invalid ones are rejected — test: `tests/unit/medals.test.ts`
- [x] Spectacle is deterministic and measures what it says: a domino row counts one link per domino and the `ball→domino` / `domino→domino` types; a ball's flight counts airtime; the same run twice gives the same score; the golden hash is unchanged — test: `tests/determinism/spectacle.test.ts`
- [x] The Robustness seal is deterministic (same machine, same seed, same verdict): a solid known solution is sealed, and a machine that only works by a hair is not — test: `tests/determinism/robustness.test.ts`
- [x] Every Garage level's known solution earns Elegance; each level has targets; the targets are in its level file — test: `tests/determinism/levels.test.ts::garage medals`
- [x] Progress keeps the best medals per level across reloads, and old progress (no medals) still loads — test: `tests/unit/progress.test.ts::medals`
- [x] In the browser, solving level 1 with one plank shows Works and Elegance on the level-complete panel, the Robustness seal finishes (worker), and the level-select card then shows the earned medals — test: `tests/browser/levels.mjs::medals`
- [x] The medals make levels worth replaying — verified by user playtest 2026-12-01 ("feels good now")

## Exit condition

User solves a level with the fewest parts and sees Elegance; replays it with a showier machine and earns Spectacle; sees the Robustness seal on a solid machine; and finds both medals on the level-select card after a reload.

## Test plan

- **Red first:** the tests above.
- **Regression:** `npm test` (golden hash unchanged), all browser tests, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition.

## Notes

- **Spectacle weights:** w₁ = 3 (types), w₂ = 1 (links), w₃ = 2 (airtime, per second) are the first answer to the gameplan's open question. Tune in playtest.

### Progress log (2026-12-01)

- Red (`test(m10)` commit) → green. 94/94 Node tests, all five browser tests, smoke, and the Chromium golden pass; the golden hash is unchanged (scoring only reads the world).
- **Targets were measured, not guessed.** Each level's Elegance budget is the cost of its cheapest known solution. Each Spectacle threshold was set from scripted searches for the showiest working machine:

  | Level | Elegance budget | Spectacle threshold | Cheapest known | Showiest found |
  |---|---|---|---|---|
  | bridge-the-gap | 2 | 7 | 5 | 7 |
  | first-bell | 4 | 8 | 6 | 8 |
  | domino-effect | 8 | 21 | 8 dominoes | 21 with 10 dominoes (over budget) |
  | into-the-cup | 5 | 11 | 10 | 11 |
  | spring-board | 4 | 14 | 11 | 14 |
  | chain-reaction | 9 | 28 | 19 | 32 with the spare dominoes |

  `tests/determinism/levels.test.ts::garage medals` checks that the cheapest solution earns Elegance and a showy machine earns Spectacle, so every target stays reachable.
- **Robustness:** the known solutions seal 20/20 except first-bell's (17/20), so its seal needs a sturdier build. A level-1 plank perched near the edge works as built but passes only 1 of 6 nudged runs. That's the robustness test's "works by a hair" case.
- **Domino effect:** its test solution is now the 8-domino build (the Elegance budget).
- **UI:**
  - The HUD shows "Parts cost N · ◆ Elegance ≤ B · ★ Spectacle ≥ S".
  - The level-complete panel lists all four medals: Spectacle updates live as the run continues, and the seal shows "testing 20 nudged runs…" until the worker answers.
  - Level-select cards show ◆ ★ ⬢, lit when earned. Medals are kept in `crm.progress.v1` and only ever added.
- **Worker:** `src/workers/robustness.worker.ts`, bundled by Vite (it carries its own copy of Rapier). If workers are unavailable it falls back to the main thread.
