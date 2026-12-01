# Milestone 11: Player can pause, scrub and slow down a run

## Status

done (2026-12-01)

## Objective

The gameplan's Run phase: *"Watch the machine play out. Scrub the timeline, slow down, pause."* The user chose this next on 2026-12-01 (milestone 10's plan listed the timeline next). The player can pause a run, drag a scrubber (or step with `,` / `.`) to any moment so far and see exactly that state, toggle slow motion with `T`, and resume. A good machine can be enjoyed (and debugged) frame by frame.

## Scope

- **Recording, not re-simulating:** the run records every step's body poses as it plays (`src/game/timeline.ts`).
  - The sim is deterministic, so the recording *is* the run's past, and the future after any moment is always identical.
  - The **playhead** moves through the recording; only at the **frontier** (the newest step) does the sim actually step.
  - Resuming after scrubbing back replays the recording up to the frontier, then continues live.
  - Goal events, dings and the WORKS! banner happen once, live; scrubbing never re-fires them.
  - This supersedes tech.md rule 5's snapshot/keyframe plan (noted there): no physics state is restored, so nothing can drift.
- **Controls** (gameplan table):
  - Space pauses/resumes.
  - `,` / `.` step one sim step back/forward (Shift: ½ s); stepping or scrubbing pauses.
  - The scrubber bar can be dragged and clicked.
  - `T` toggles slow motion (¼ speed).
  - Gamepad: LT/RT scrub while paused; Y toggles slow motion while running.
- **Scrubber bar:** at the bottom during runs (where the tray was), with play/pause, the time (s), the recorded span and playhead, and a slow-mo toggle with a "¼×" indicator.
- **The director camera** films the playhead's state, so it works while scrubbing too.
- **Text hook:** `timeline` with `playhead`, `frontier`, `paused`, `slow`.

## Out of scope

- Energy-ribbon overlay (later milestone).
- Near-miss replay (backlog).
- Saving replays or sharing runs (replay codes, later).
- Scrubbing beyond the recorded frontier (the future is only computed by playing).

## Dependencies

- **Depends on:** milestones 02 (run lifecycle), 08 (director camera, tray hiding), 03 (gamepad).
- **Blocks:** energy ribbon, near-miss replay.

## Acceptance criteria

- [x] The timeline records one frame per sim step and returns any recorded frame exactly — test: `tests/unit/timeline.test.ts`
- [x] Scrubbing to step n shows exactly the state a fresh run has at step n. Resuming from there replays to the frontier and continues, and the step-600 hash equals an uninterrupted run's — test: `tests/determinism/timeline.test.ts::scrub and resume`
- [x] Goals and bell strikes fire once: scrubbing back and replaying past them emits no new `goalHit` or `bellStruck` — test: `tests/determinism/timeline.test.ts::events fire once`
- [x] Slow motion plays at ¼ speed (four fixed ticks per sim step), `,` / `.` step exactly one step and pause, and stepping clamps to [0, frontier] — test: `tests/unit/timeline.test.ts::controls`
- [x] In the browser:
  - pausing and dragging the scrubber to about half shows the recorded state there
  - `.` steps forward one step
  - `T` shows slow motion
  - resuming returns to the frontier

  — test: `tests/browser/timeline.mjs`
- [x] Pausing, scrubbing and slow motion feel smooth and make machines fun to watch — verified by user playtest 2026-12-01 ("feels good now")

## Exit condition

User runs a machine, pauses mid-chain, drags back to watch a domino fall again, steps frame by frame, switches to slow motion, and resumes to the end.

## Test plan

- **Red first:** the tests above.
- **Regression:** `npm test` (golden hash unchanged; the sim is untouched), all browser tests, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition.

## Notes

- **Memory:** a 60 s run records 7,200 frames × (bodies × 9 floats: position, rotation, planar velocity). With 30 bodies that's about 7.8 MB as Float32, fine for a browser.

### Progress log (2026-12-01)

- Red (`test(m11)` commit) → green. 99/99 Node tests, all six browser tests, smoke and the Chromium golden pass. The sim is untouched, so the golden hash is unchanged.
- **How it works:**
  - `src/game/timeline.ts` packs each step's bodies into a Float32 frame.
  - `Game` keeps `playhead` and `frontier`. `tick()` advances the playhead through the recording and steps the sim only at the frontier, so events (goals, dings, WORKS!) fire only on live steps.
  - The new actions `scrub`, `scrubTo` and `slowmo` work only during a run. Scrubbing pauses.
- **Frame loop:** time is scaled by `playSpeed` (¼ in slow motion), so slow motion is four real ticks per sim step, and `advanceTime` honours it. The renderer interpolates between the playhead's frames, so the director camera films scrubbed moments too.
- **UI:**
  - The scrubber (`src/ui/scrubber.ts`) replaces the tray at the bottom during runs: play/pause, a draggable track with the playhead, the time, and a ¼× toggle.
  - The run hints list `, / .` and `T`.
  - Gamepad: LT/RT scrub while paused (harder press = faster); Y toggles slow motion during runs (it stays "free placement" in build).
- **Browser test note:** real animation frames keep playing between CDP calls, so the slow-motion check measures from just before `advanceTime` (±4 steps; full speed would be 120).
