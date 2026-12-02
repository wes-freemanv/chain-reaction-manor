# Milestone 12: Player can build and run a machine in a full 3D room

## Status

in-progress

## Objective

First step of the rooms plan ([ADR-0003](../architectural-decisions/0003-full-3d-rooms.md)), chosen by the user on 2026-12-02 ("merge it and start milestone 12"). After the 2.5D Garage tutorial, the game moves into rooms with width, height and depth, plus time through the run timeline. This milestone builds the framework and one test room, `room-test`:

- full 3D physics
- a build view that starts from above and moves between focus areas
- parts that land on whatever surface is under the cursor
- runs, scrubbing and the director camera in 3D

Room goals and the first real room come in the next milestone.

## Scope

- **3D part specs:** `PartBase` gains optional integer `z` (depth, mm) and `yaw` (degrees about the vertical +Y axis).
  - The part's orientation is yaw first, then its existing `rot` as a tilt about the part's own Z axis: q = q_yaw · q_rot, built from the angle table, so there is no trig in sim.
  - Absent `z` / `yaw` means 0, exactly today's specs.
- **3D levels:** `LevelDef` gains `space: '3d'`, `room` bounds (`minX..maxX`, `minZ..maxZ`, `maxY`, mm) and `focus` areas (`{ name, x, y, z, size }`). The level file format reads and writes them, and a level without `space` is 2.5D.
- **3D sim** (`SimOptions.space`):
  - Dynamic bodies move and rotate on every axis: no plane lock, no `pinToPlane`.
  - Rolling resistance, air drag and settling use the full 3D velocity and spin.
  - Body states carry `vz`, and the timeline records it.
  - Garage (2.5D) behaviour and the milestone 01 golden hash are unchanged.
  - A new 3D golden fixture, `tabletop`, is pinned in `tests/golden/`.
- **3D placement** (`src/game/space-query.ts`): a static Rapier query world of the build answers three questions.
  - **drop:** where does this part land when lowered at (x, z)? A shape cast straight down.
  - **overlap:** does a part intersect anything?
  - **pick:** which player part is under the cursor?
  - The query world is rebuilt only when the build changes. The answers are rounded to whole mm.
- **Build controls in rooms:**
  - The cursor moves on the floor plan (x, z). Every part, fixed ramps included, drops onto the surface below.
  - PageUp / PageDown **lift** the part in hand (fixed parts can float, as in the Garage).
  - Q / E turn it (**yaw**, 15°; Ctrl+wheel 1°). Z / C **tilt** it (`rot`, 5°: see the progress log).
  - Gamepad: LB/RB yaw, LT/RT tilt, and D-pad up/down lift while a part is in hand.
- **Room camera** (`src/render/room-camera.ts`):
  - Building starts from above (looking down at 70°).
  - F / Shift+F (gamepad: right-stick click) jump between the level's focus areas; the focus bar shows their names.
  - WASD / right stick pan, the wheel zooms, and middle-drag orbits (yaw ±60°, pitch 35°–85°). The camera never flies free.
  - During a run, the director (milestone 08) frames the action on the floor plan and cuts between three-quarter angles. Reset returns to the build view.
- **Room rendering:** a floor and two back walls, and parts drawn at their 3D pose (z and yaw), in build and run.
- **Text hook:** `space`, `focus` (current name and list), and 3D part fields (`z`, `yaw`, and the body `z`).

## Out of scope

- Room goals and a recipe checklist, the first real room, and room unlocks (next milestones).
- New parts made for 3D (cup front/back walls, side rails on chutes). The test room uses parts that already work in 3D.
- The level editor and Freestyle in 3D (later milestone).
- Gamepad orbit (keyboard/mouse only for now). Captured in the backlog.
- Cross-browser determinism of the 3D fixture beyond Chromium + Node (Firefox manual check as for milestone 01).

## Dependencies

- **Depends on:** milestones 02 (build/run/reset), 05 (surface snap), 08 (director camera), 11 (timeline).
- **Blocks:** room goals and the first room.

## Acceptance criteria

- [x] 3D specs validate (integer `z` / `yaw`). Rooms round-trip through the level format. Yaw-then-tilt orientation matches the expected quaternion, and yaw 0 equals today's orientation exactly — test: `tests/unit/space3d.test.ts`
- [x] 3D physics: a ball rolling down a plank that is yawed and tilted moves in depth (z), but stays at z = 0 in a 2.5D level. A domino row running along depth topples to the end. The `tabletop` fixture's step-600 hash is stable and matches its golden file. The Garage golden hash is unchanged — test: `tests/determinism/room3d.test.ts`
- [x] 3D placement: a ball held over the table rests on the table top, and over the floor it rests on the floor. A block over another block stacks on top. Lift raises the ghost. Q/E change yaw, not tilt, and Z/C change tilt. Spots outside the room are refused. Grabbing picks the part under the cursor — test: `tests/unit/build3d.test.ts`
- [x] In the browser:
  - `?level=room-test` opens a 3D room seen from above
  - F moves to the next focus area
  - a ball placed on the table lands on it
  - Run rolls it down a ramp in depth (z changes)
  - the scrubber still works
  - Reset puts it back

  — test: `tests/browser/room.mjs`
- [ ] Building in 3D from above feels readable and placing parts on surfaces is easy — verified by user playtest

## Exit condition

User opens the test room, looks around the focus areas, places a ramp and a ball on the table from above, turns and tilts the ramp, runs it, and watches the ball roll off toward the back of the room and ring the bell.

## Test plan

- **Red first:** the tests above.
- **Regression:** `npm test` (Garage golden unchanged), all browser tests, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition.

## Notes

- **Why Rapier queries for placement:** 3D overlap and drop tests for tilted, compound and trimesh parts would otherwise need hand-written 3D separating-axis math. A query world that is never stepped for gameplay (one zero-gravity step fills its query structures) gives exact answers from the same colliders the sim uses.

### Progress log (2026-12-02)

- Red (`test(m12)` commit) → green. 111/111 Node tests, all seven browser tests, smoke, and the Chromium determinism check pass. Both golden files match in Node and Chromium: the Garage's `domino-run` (unchanged) and the new 3D `tabletop`.
- **Sim:**
  - `buildWorld(…, space, room)`: rooms free every axis.
  - The room bounds become four wall colliders, added after the parts so IDs and order are untouched. They were needed because balls rolled off the floor's edge.
  - Body states carry `vz`, and the timeline records it.
- **Placement:**
  - `src/game/space-query.ts` keeps a fixed-only Rapier world of the build, rebuilt only when the part list changes. It answers the drop (shape cast), overlap (shapes shrunk by the 1 mm tolerance) and pick (a vertical ray) questions.
  - `BuildState` lowers every part onto the surface under the cursor, 1 mm clear, plus any `lift`.
- **Tilt step changed from 15° to 5°.** A scripted search found that every one-plank solution in the test room tilts 5–10°, and 15° ramps throw the ball off the table. The unit and browser tests that expected 15° now expect 5°. A new known-solution test builds the winning ramp with the real controls and hears the bell: yaw 315, tilt 5°, at (400, −300).
- **Camera:**
  - `src/render/room-camera.ts`: building looks down at 70°; F, Shift+F and the focus bar move between areas; WASD pans; the wheel zooms; middle-drag orbits (±60° yaw, 35–85° pitch).
  - Runs use the milestone 08 director on the floor plan, filmed from three-quarter angles.
- **Look:** back and left walls (front and right walls exist in physics only). In rooms the floor is drawn darker than the furniture. The HUD shows room controls.
- **Browser determinism:** the page and `scripts/determinism-browser.mjs` now check the 3D fixture too.
