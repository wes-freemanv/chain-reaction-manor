# Milestone 02: Player can build, run and reset a machine with mouse and keyboard

## Status

planned

## Objective

Deliver the first playable slice of the core loop, **Build → Run → Reset → Iterate**, with mouse and keyboard. The player picks parts from a tray, places, moves, rotates and deletes them on the 2.5D board, presses Run to watch them simulate, and presses Reset to get every part back exactly where they put it. This milestone introduces the architecture the rest of the game reads from: the game-mode state machine, the event bus and the semantic input-action layer. Each of those has an immediate consumer here, and gamepad support (03) and the parts/levels milestone build directly on them.

## Scope

- **Game-mode state machine:** `Build ⇄ Run`, with Run sub-states `Playing / Paused`. Menu, LevelSelect and Results come later. Editing is impossible during Run.
- **Event bus:** `src/core/event-bus.ts`, typed and synchronous. The sim emits `runStarted`, `contact` and `runEnded`. `runEnded` fires when every body sleeps or the sim hits the 60 s cap. Render and UI subscribe. Nothing outside `sim/` mutates sim state.
- **Input abstraction:** `src/input/`. Keyboard and mouse map to semantic actions (`cursorMove`, `pick`, `place`, `rotateCoarse`, `rotateFine`, `toggleSnap`, `delete`, `runPause`, `reset`, `pan`, `zoom`). Gameplay code only sees actions.
- **Build mode with milestone 01's primitives** (`ball`, `plank`, `box`):
  - **Tray:** click an item or press 1–9 to pick it. Each part type has a count limit.
  - **Place / move:** click to place, drag to move.
  - **Snap:** positions snap to the 0.1 m grid, and holding Shift disables snap.
  - **Rotate:** Q/E rotate by 15° and Ctrl+scroll rotates by 1°. Rotation is an integer degree index into the milestone 01 angle table.
  - **Delete:** Delete or Backspace.
  - **Placement feedback:** a valid (green) or invalid (red, overlapping) tint. Invalid placements are rejected.
  - **Hover highlight:** a basic highlight on the part under the cursor.
- **Run / Reset:**
  - Space runs or pauses.
  - R resets by rebuilding from the build's part list (tech.md rule 5). That gives an exact restore, and a second Run replays identically.
- **Camera:** pan with middle-drag or WASD, zoom with the scroll wheel, within board bounds. The camera never orbits.
- **A fixed test level:** a static ledge holding the energy-source ball and a floor. No goals yet.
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

- [ ] The state machine allows Build→Run on `runPause`, Run Playing⇄Paused on `runPause`, and Run→Build on `reset`. Edit actions in Run are rejected and leave state unchanged — test: `tests/unit/game-mode.test.ts::mode transitions and edit lock`
- [ ] Placement snaps to the 0.1 m grid, and with `toggleSnap` held it keeps the raw position — test: `tests/unit/placement.test.ts::grid snap and bypass`
- [ ] Rotation changes the degree index by ±15 or ±1 and wraps at 0/360, with no float trig in the path — test: `tests/unit/placement.test.ts::rotation steps wrap`
- [ ] An overlapping placement is reported invalid and is not added to the part list — test: `tests/unit/placement.test.ts::overlap rejected`
- [ ] Build → Run → Reset → Run gives the same step-600 hash both times — test: `tests/determinism/reset.test.ts::reset replays identically`
- [ ] `runEnded` fires once, when every body sleeps or at the 60 s cap — test: `tests/unit/run-end.test.ts::runEnded fires once`
- [ ] In the browser, a CDP-driven sequence (pick a ball, click to place, pick a plank, place it, press Q twice, Space, `advanceTime(3000)`, R) leaves the part list identical to before Run, and the plank's rotation index is 30 — test: `tests/browser/build-run-reset.mjs`
- [ ] The tray count decrements on place and increments on delete, and picking a part at 0 is refused — test: `tests/browser/build-run-reset.mjs::tray counts`
- [ ] Placing, rotating and resetting feel snappy and precise with mouse and keyboard, and the valid/invalid tint is readable — verified by user playtest

## Exit condition

User places a ball on the ledge and a plank as a ramp beneath it using the mouse and keyboard, presses Space and watches the ball roll down the ramp, then presses R. Every part snaps back to exactly where they put it, and pressing Space again replays the same run.

## Test plan

- **Red first:** write the unit and determinism tests above before implementing. The browser test is written next and fails on the missing tray.
- **Browser tests:** extend the CDP client from `scripts/smoke-boot.mjs` into a small shared helper (`tests/browser/cdp.mjs`) so the smoke test and the gameplay tests share one launcher.
- **Regression:** run `npm test`, `npm run test:determinism` and the browser tests before marking the milestone done. Milestone 01's golden hash must be unchanged.
- **Manual playtest:** build the exit-condition machine three times with different ramp angles, and confirm that Reset is always exact.

## Notes

- Positions are integer millimetres (set in milestone 01). Grid snap rounds to multiples of 100 mm, and snap-off (Shift) keeps 1 mm resolution. Positions stay integers until `buildWorld` converts them, which keeps part lists exactly serializable for replay codes later.
- Part IDs are assigned by a monotonic counter in the build state, never derived from time, and deleted IDs are never reused within a build.
