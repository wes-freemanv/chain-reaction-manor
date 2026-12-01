# Milestone 02: Player can build, run and reset a machine with mouse and keyboard

## Status

done (2026-11-30)

## Objective

Deliver the first playable slice of the core loop, **Build → Run → Reset → Iterate**, with mouse and keyboard. The player picks parts from a tray, places, moves, rotates and deletes them on the 2.5D board, presses Run to watch them simulate, and presses Reset to get every part back exactly where they put it. This milestone introduces the architecture the rest of the game reads from: the game-mode state machine, the event bus and the semantic input-action layer. Each of those has an immediate consumer here, and gamepad support (03) and the parts/levels milestone build directly on them.

## Scope

- **Game-mode state machine:** `Build ⇄ Run`, with Run sub-states `Playing / Paused`. Menu, LevelSelect and Results come later. Editing is impossible during Run.
- **Event bus:** `src/core/event-bus.ts`, typed and synchronous. The game emits `runStarted`, `runEnded` and `modeChanged`. (`contact` is deferred, see Notes.) `runEnded` fires when every body sleeps or the sim hits the 60 s cap. Render and UI subscribe. Nothing outside `sim/` mutates sim state.
- **Input abstraction:** `src/input/`. Keyboard and mouse map to semantic actions (`cursorMove`, `pick`, `place`, `rotateCoarse`, `rotateFine`, `toggleSnap`, `delete`, `runPause`, `reset`, `pan`, `zoom`). Gameplay code only sees actions.
- **Build mode with milestone 01's primitives** (`ball` = dynamic ball, `plank` = **fixed** plank for ramps, `box` = dynamic block):
  - **Tray:** click an item or press 1–9 to pick it. Each part type has a count limit.
  - **Place / move:** click to place, drag to move.
  - **Snap:** positions snap to the 0.1 m grid, and holding Shift disables snap.
  - **Rotate:** Q rotates +15° (counter-clockwise) and E rotates −15°. Ctrl+scroll rotates ±1°. Rotation is an integer degree index into the milestone 01 angle table.
  - **Delete:** Delete or Backspace.
  - **Placement feedback:** a valid (green) or invalid (red, overlapping) tint. Invalid placements are rejected.
  - **Hover highlight:** a basic highlight on the part under the cursor.
- **Run / Reset:**
  - Space runs or pauses.
  - R resets by rebuilding from the build's part list (tech.md rule 5). That gives an exact restore, and a second Run replays identically.
- **Camera:** pan with middle-drag or WASD, zoom with the scroll wheel, within board bounds. The camera never orbits.
- **A fixed test level (`garage-test`):** a floor and a static ledge tilted 5° so a ball placed on it rolls off. No goals yet.
- **Fixture level (`?level=domino-run`):** milestone 01's domino machine as a watch-only level (empty tray), so its golden-hash check keeps running in the real game page.
- **`render_game_to_text()`** reports the mode, the part list (ID, type, cell position, rotation index), the selection, tray counts and the current hash.

## Out of scope

- Gamepad input, the soft-snap cursor and device-following prompts (milestone 03).
- Material swapping and the real part catalog: ramp, domino, funnel, chute, spring, goals (the parts/levels milestone).
- The timeline scrubber, slow-mo and the energy ribbon (later milestones).
- Undo/redo (in the gameplan for mouse and keyboard, but not needed to prove the loop). Added to the backlog.
- Spring-eased placement animation and other juice (the `/design-game` milestone).
- Level goals, inventory costs and medals (later milestones).

## Dependencies

- **Depends on:** milestone 01 (deterministic world builder, angle table, hash).
- **Blocks:** milestone 03 (it reuses the action layer), and the parts/materials/levels milestone.

## Acceptance criteria

- [x] The state machine allows Build→Run on `runPause`, Run Playing⇄Paused on `runPause`, and Run→Build on `reset`. Edit actions in Run are rejected and leave state unchanged — test: `tests/unit/game-mode.test.ts::mode transitions and edit lock`
- [x] Placement snaps to the 0.1 m grid, and with `toggleSnap` held it keeps the raw position — test: `tests/unit/placement.test.ts::grid snap and bypass`
- [x] Rotation changes the degree index by ±15 or ±1 and wraps at 0/360, with no float trig in the path — test: `tests/unit/placement.test.ts::rotation steps wrap`
- [x] An overlapping placement is reported invalid and is not added to the part list — test: `tests/unit/placement.test.ts::overlap rejected`
- [x] Build → Run → Reset → Run gives the same step-600 hash both times — test: `tests/determinism/reset.test.ts::reset replays identically`
- [x] `runEnded` fires once, when every body sleeps or at the 60 s cap — test: `tests/unit/run-end.test.ts::runEnded fires once`
- [x] In the browser, a CDP-driven sequence (pick a ball, click to place, pick a plank, place it, press Q twice, Space, `advanceTime(3000)`, R) leaves the part list identical to before Run, and the plank's rotation index is 30 — test: `tests/browser/build-run-reset.mjs`
- [x] The tray count decrements on place and increments on delete, and picking a part at 0 is refused — test: `tests/browser/build-run-reset.mjs::tray counts`
- [x] Run starts with an arming phase (`RUN_ARMING_TICKS` fixed ticks, no physics steps) while the camera eases to fit the machine, then plays. Space during arming skips it — test: `tests/unit/game-mode.test.ts::mode transitions and edit lock`
- [x] After a successful place the hand is empty. An invalid place is refused, emits `placementRefused` and keeps the part in hand. A drag released on an invalid spot springs back to its original position — test: `tests/unit/build-state.test.ts`
- [x] The follow camera's target is the speed-weighted centre of moving bodies, holds when nothing moves, and is clamped to board bounds — test: `tests/unit/camera-follow.test.ts`
- [x] Placing, rotating and resetting feel snappy and precise with mouse and keyboard, and the valid/invalid tint is readable — verified by user playtest 2026-11-30 ("ghost is easy to see")
- [x] The camera visibly fits the machine on Run, follows the action during the run, and eases back to the build view on Reset. The refusal shake and the ~80 ms rotation turn read clearly — verified by user playtest 2026-11-30 ("camera follow feels about right")

## Exit condition

User places a ball on the ledge and a plank as a ramp beneath it using the mouse and keyboard, presses Space and watches the ball roll down the ramp, then presses R. Every part snaps back to exactly where they put it, and pressing Space again replays the same run.

## Test plan

- **Red first:** write the unit and determinism tests above before implementing. The browser test is written next and fails on the missing tray.
- **Browser tests:** extend the CDP client from `scripts/smoke-boot.mjs` into a small shared helper (`tests/browser/cdp.mjs`) so the smoke test and the gameplay tests share one launcher.
- **Regression:** run `npm test`, `npm run test:determinism` and the browser tests before marking the milestone done. Milestone 01's golden hash must be unchanged.
- **Manual playtest:** build the exit-condition machine three times with different ramp angles, and confirm that Reset is always exact.

## Notes

**Feel decisions (user Q&A, 2026-11-29):**

| # | Topic | Decision |
|---|---|---|
| 1 | After place | Empty hand: one click = one part. **Superseded 2026-12-01** by milestone 08: the picked part stays in hand until the slot runs out |
| 2 | Snapping | 10 cm grid by default, Shift = free (1 mm). **Changed 2026-11-30:** 1 cm grid plus surface snap for loose parts (milestone 05 playtest) |
| 3 | Ghost | Translucent copy, green where it fits, red where it overlaps |
| 4 | Bad drop | Refused, with a quick red shake; the part stays in hand |
| 5 | Move parts | Click-and-drag; an invalid release springs back |
| 6 | Rotate | ~80 ms eased turn, visual only (the real angle changes instantly) |
| 7 | Run start | Camera eases to fit the whole machine (arming phase counted in fixed ticks), then physics starts |
| 8 | Reset | Parts snap back instantly; the camera eases back to the pre-Run view |
| 9 | Run camera (**superseded 2026-12-01** by milestone 08's director camera: master shot, angles and cuts) | Follows the action (speed-weighted centre and bounds of moving bodies, damped spring). Manual pan/zoom takes over until the next Run. This lets larger finished machines stay readable |
| 10 | Tray | Bottom bar of icon cards: icon, name, count badge, hotkey; greyed out at 0 |

- **Deviation: `contact` event deferred** to the audio/energy milestone. Enabling Rapier collision events changes collider flags, which changes the world snapshot and therefore milestone 01's golden hash. It also has no consumer until audio or the energy ribbon exists.
- **Extra actions:** `release` (mouse up, ends a drag) and `cancel` (Esc) join the action list.
- **Interaction model:**
  - Picking from the tray holds a ghost part, and clicking places it (the tray count drops at placement, not at pick).
  - Mouse-down on a placed part grabs it to move. An invalid drop reverts it.
  - The last placed or grabbed part is selected, and Q/E/Ctrl+scroll/Delete act on it. A rotation that would overlap is refused.
- **IDs:** level parts use 1–999 and player parts start at 1000, so creation order (ascending ID) is level first.
- **Run lifecycle:** Run builds a fresh sim from level parts + player parts. Reset disposes it. Stepping stops at `runEnded`.

- Positions are integer millimetres (set in milestone 01). Grid snap rounds to multiples of 100 mm, and snap-off (Shift) keeps 1 mm resolution. Positions stay integers until `buildWorld` converts them, which keeps part lists exactly serializable for replay codes later.
- Part IDs are assigned by a monotonic counter in the build state, never derived from time, and deleted IDs are never reused within a build.

### Progress log (2026-11-29)

- Red → green in three commits: core tests (`bd527ca`) → headless core (`bba29b6`), then the browser test (`945c216`) → UI wiring.
- **Test corrections (setup only, not behavior):**
  - The overlap-on-rotate test needed Shift held, because with the grid on, y = 30 snapped into the floor.
  - The browser test now waits for the camera to finish easing back after Reset before clicking.
  - The follow "clamp" test now uses a near-edge body, because far off-board bodies are deliberately ignored (see below).
- **Found in live-iterate:**
  - A ball could roll off the board end and fall forever, and the follow camera chased it below the floor. Fixes: `garage-test` gained end walls, and the follow camera ignores bodies more than 0.5 m off the board (`OFF_BOARD_MARGIN_M`, tested).
  - The back wall now starts at floor level (no dark shadow band under the floor).
- **Dev-machine note:** headless software-rendered screenshots were extremely slow during this session (load 9–12 on 2 cores, ~33% CPU steal). The follow-camera visuals are therefore left to the user playtest AC rather than automated screenshots.
