# Milestone 05: Player can build a machine with springs, funnels and chutes that rings a bell

## Status

in-progress

## Objective

Give the player the rest of the Garage's "fun" parts and a reason to build: goals.
- **Bumpers** add the first elastic kick.
- **Funnels** gather stray balls.
- **Curved chutes** turn a drop into a sweeping run.
- A **bell** and a **cup** become level goals that fire a `goalHit` event. A run where every goal fires earns **Works**.

Without goals there are no real levels for the level builder (06) to author. The user confirmed this order on 2026-11-30.

## Scope

- **Compound part shapes:** `src/sim/shapes.ts` gives every part type its local shape list (circles and rotated boxes, integer mm and integer degrees). That one source feeds:
  - the Rapier colliders (one body, several colliders at local offsets)
  - placement overlap and hit tests (shapes transformed with the angle table)
  - rendering (one group per part)

  Ball and box parts keep a single shape at the origin, so the milestone 01 golden hash is unchanged.
- **Parts** (file-per-part in `src/sim/parts/` and `src/render/parts/`; all static, all with a material):
  - **Bumper** (`bumper`): a 300 × 40 mm rubber pad. A dynamic body that newly touches its face gets a deterministic kick of `BUMPER_KICK_MPS` along the pad's normal, on top of the normal bounce.
  - **Funnel** (`funnel`): two walls in a V, with a 440 mm mouth and a 120 mm neck, 300 mm tall. Wood, steel or felt.
  - **Curved chute** (`chute`): a quarter-circle trough of radius 600 mm, built from nine 10° segments using the angle table. A ball entering at the top leaves the bottom along the exit tangent (horizontal at rot 0). Wood, steel or ice.
- **Goals** (level parts, static, brass):
  - **Bell** (`bell`): fires `goalHit` once, the first time a dynamic body arrives at more than `BELL_STRIKE_SPEED_MPS`. A resting or creeping body never rings it.
  - **Cup** (`cup`): a U, 160 mm wide inside. It fires once a ball's centre has rested inside it (speed < `CUP_REST_SPEED_MPS`) for `CUP_REST_STEPS` (0.5 s).
  - Goal checks run in the sim, in ID order, from contact and position data, using only `+ - * /` and `sqrt`.
- **Events:**
  - `goalHit { id, kind, step, all }`; `all` is true when this hit completes every goal.
  - `runEnded` carries `works: boolean` (true only when the level has goals and every one fired).
- **HUD:** a "WORKS!" banner on the completing hit, and goal glow in the scene.
- **Levels:** `garage-test` gets a bell on the floor near the right wall, and the tray gains bumper (7), funnel (8) and chute (9).

## Out of scope

- Elegance/Spectacle medals, the Robustness seal, chain-link scoring (scoring milestone).
- Goal-hit juice: slow-mo flourish, medal animation (`/design-game`).
- Bell sound (audio milestone).
- Button and plant-pot goals (later Garage levels).
- Dynamic (movable) springs. The bumper is a fixed pad.

## Dependencies

- **Depends on:** milestone 04 (materials).
- **Blocks:** milestone 06 (the builder places goals and these parts).

## Acceptance criteria

- [ ] Compound shapes: a ball sitting inside a funnel's V or a chute's curve does not overlap it, but a ball on a wall does. Ball and box parts still build exactly as before (golden hash unchanged) — test: `tests/unit/placement.test.ts::compound shapes`, `tests/determinism/golden.test.ts`
- [ ] A ball dropped 0.5 m onto a flat bumper rebounds higher than 0.5 m and lower than 2.5 m — test: `tests/determinism/fun-parts.test.ts::bumper`
- [ ] Wood balls dropped at five spots across a funnel's mouth all pass through its neck (|x| < 60 mm at neck height) and fall below it — test: `tests/determinism/fun-parts.test.ts::funnel`
- [ ] A ball dropped into the top of a chute leaves its bottom end moving right, within 20° of horizontal — test: `tests/determinism/fun-parts.test.ts::chute`
- [ ] The bell fires once when struck, and never for a ball set down against it at rest — test: `tests/determinism/goals.test.ts::bell`
- [ ] The cup fires after a ball rests inside for 0.5 s, not while the ball is moving, and never for a ball resting just outside it — test: `tests/determinism/goals.test.ts::cup`
- [ ] `goalHit` is emitted once per goal, `all` is true on the last one, and `runEnded.works` is true only when every goal fired — test: `tests/unit/run-end.test.ts::works`
- [ ] In the browser, the tray shows 9 cards, including bumper, funnel and chute, and a ball dropped onto `garage-test`'s bell shows "WORKS!" — test: `tests/browser/build-run-reset.mjs::goals`
- [ ] The new parts are fun to combine, and the goal feedback reads clearly — verified by user playtest

## Exit condition

User builds a machine in `garage-test` that rolls a ball through a chute and off a bumper into the bell, presses Space, and sees "WORKS!".

## Test plan

- **Red first:** the tests above.
- **Regression:** `npm test` (golden hash unchanged), `npm run test:browser`, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition on the hosted build and `npm run dev`.

## Notes

- **Bell trigger:** the original note said "impulse above a threshold". The trigger is now the striking body's speed on first contact. Impulse scales with mass, so a heavy steel ball nudged gently would ring the bell, and a resting contact produces impulse every step.
- Tune the bumper kick and the bell/cup thresholds in playtest. All live in `src/sim/constants.ts`.
