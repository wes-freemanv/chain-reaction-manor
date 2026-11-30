# Milestone 04: Materials matter, and the player has a whole family of balls

## Status

in-progress

## Objective

Make materials a real decision. Each material has its own friction, bounce and rolling resistance, and the player can swap a part's material and immediately see a different machine. The tray gains the ball family:
- wood, steel and rubber balls
- golf balls
- ping-pong balls, which are light enough to float, drift and be shoved around by heavier parts

It also gains dominoes. This comes first among the user's 2026-11-30 requests ("account for friction of materials used", "make it a lot more fun", "golf balls and ping-pong balls") because every later part (springs, funnels, chutes, goals, Vehicles and tracks) and the level builder read from the material system.

## Scope

- **Material table** in `src/sim/materials.ts`: `wood | steel | rubber | ice | felt | golf | celluloid`, each with an effective density, friction, restitution, rolling resistance and air drag (linear damping).
- **Pair rule:** every material collider uses Rapier's `Multiply` combine rule for friction and restitution. Each per-material coefficient is the square root of its "against itself" value, so like-on-like contacts hit the intended value and mixed pairs land between. Ice makes anything slip, felt deadens bounces and rubber grips.
- **Rolling resistance** applied deterministically in the sim step. Rapier has none, so without it balls roll forever. A ball touching felt stops quickly, wood slows it gently, and ice barely does.
- **Part specs gain an optional `mat`.** Specs without one keep the milestone 01 primitive path, so the domino-run golden hash is unchanged.
- **Catalog** (file-per-part, `src/sim/parts/<kind>.ts`):
  - `ball` r 40 mm (wood/steel/rubber)
  - `plank` (static; wood/steel/rubber/ice/felt)
  - `box` (block, wood)
  - `domino` (wood)
  - `golf-ball` r 21 mm, about 46 g
  - `ping-pong-ball` r 20 mm, 2.7 g, hollow-shell inertia, air drag
- **Material swap:** Tab cycles to the next material, Shift+Tab to the previous, and right-click to the next. It acts on the held ghost or the selected part, through the kind's allowed list and an optional per-tray-slot allowlist. It is refused for fixed-material kinds (golf, ping-pong) and locked during Run.
- **Levels:** `garage-test` keeps its tray prefix and adds domino, golf and ping-pong. New `?level=material-lab` has three identical ramps in ice, wood and felt.
- **Render:** a material look per id, and the tray shows the current material. `render_game_to_text()` reports `mat`.

## Out of scope

- Springs/bumpers, funnels, curved chutes, goal objects and Works detection (milestone 05).
- Material costs and Elegance budgets (scoring milestone).
- A radial/right-click material *menu* with icons (`/design-game` polish). Right-click cycles for now.
- Gamepad material swap (X radial, milestone 03).
- Collision SFX per material pair (audio milestone; needs `contact` events).
- Magnetized steel (backlog).

## Dependencies

- **Depends on:** milestone 02 (build/run/reset, tray, actions), milestone 01 (deterministic world builder, golden hash).
- **Blocks:** milestone 05 (fun parts and goals), milestone 06 (dev level builder).

## Acceptance criteria

- [ ] Every material's like-on-like friction and restitution (coefficient × coefficient) are within 1e-3 of the intended target, and every material id has a complete entry — test: `tests/unit/materials.test.ts`
- [ ] A wood block on a 15° plank slides down an **ice** plank, and stays put on **felt** and **rubber** — test: `tests/determinism/materials.test.ts::friction decides sliding`
- [ ] Dropped from 1 m onto a steel plank, rubber and golf balls rebound higher than a wood ball, and a ball rebounds lower from felt than from steel — test: `tests/determinism/materials.test.ts::bounce by material`
- [ ] A wood ball launched along the floor at the same speed travels farther on wood than on felt, and farthest on ice — test: `tests/determinism/materials.test.ts::rolling resistance`
- [ ] A ping-pong ball dropped from 2 m lands later than a golf ball (air drag), and a moving steel ball shoves a ping-pong ball much farther than the ping-pong ball shoves it — test: `tests/determinism/materials.test.ts::ping-pong is light and draggy`
- [ ] The same material build run twice gives an identical step-600 hash, and the milestone 01 golden hash is unchanged — test: `tests/determinism/materials.test.ts::material runs are deterministic`, `tests/determinism/golden.test.ts`
- [ ] `swapMaterial` cycles a ball wood → steel → rubber → wood (and back with dir −1), respects a tray-slot allowlist, is refused with `fixedMaterial` for a golf ball, and is locked during Run. A placed part keeps its `mat` through Run → Reset — test: `tests/unit/build-state.test.ts::material swap`
- [ ] In the browser: pick a ball, press Tab twice, and `render_game_to_text()` shows the held `mat: 'rubber'`. Place it, Run, Reset, and the part still has `mat: 'rubber'` — test: `tests/browser/build-run-reset.mjs::material swap`
- [ ] Each material is distinguishable at a glance (look and tray label) — verified by user playtest
- [ ] Swapping materials changes how the machine behaves in a way that's visible and fun: ping-pong floats and gets shoved around, golf zips, felt stops things — verified by user playtest

## Exit condition

User opens `?level=material-lab`, drops the same wood ball onto the ice, wood and felt ramps, and sees three clearly different outcomes. Then they press Tab to make a ball rubber and watch it bounce, then try golf and ping-pong balls.

## Test plan

- **Red first:**
  - `tests/unit/materials.test.ts`
  - `tests/determinism/materials.test.ts`
  - the material-swap cases in `tests/unit/build-state.test.ts`
  - the material case in `tests/browser/build-run-reset.mjs`
- **Regression:** `npm test` (golden unchanged, no `golden:update`), `npm run typecheck`, `npm run lint`, `npm run test:browser`, `npm run smoke` and `npm run test:determinism` with the dev server running.
- **Manual playtest:** the exit condition, plus building a small machine in `garage-test` with dominoes and mixed balls.

## Notes

- Rapier picks the combine rule with the higher enum value when two colliders disagree. Average < Min < Multiply < Max, so a material collider touching an unmaterialed (legacy) collider uses Multiply with the legacy coefficient. Garage levels tag their statics with a material so this never matters in practice.
- Square-root coefficients are written as literals, because `sim/` lint bans `**` and `Math.pow`.
- Rolling resistance uses the **max** rolling coefficient among the surfaces a ball touches, which makes it independent of contact iteration order.
