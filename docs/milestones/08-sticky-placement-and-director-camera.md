# Milestone 08: Placing repeats the picked part, and runs are filmed like a multi-camera shoot

## Status

done (2026-12-01)

## Objective

Two feel changes from the user's playtest on 2026-12-01:

1. *"When you select an item, keep the same item placeable until they run out or switch to a different item, so you don't have to click the same button every time."*
2. *"Slow down the camera movements and keep it a little further away, using angles and cuts rather than always following the object moving the most. The camera itself moving is fine but it's also okay to use multiple camera angles (as if the scene is being viewed with multiple cameras)."*

Both revise milestone 02 feel decisions: #1 "Empty hand after place" and #9 "Run camera follows the action". Building a domino row becomes pick once and click, click, click. A run becomes something to watch: a wide master shot, slow camera moves, and cuts between angles as the action travels, with a close-up when a ball heads for a goal.

## Scope

- **Sticky placement:**
  - After a successful place, the same kind (with the same rotation and material) stays in hand while that tray slot has parts left. When it runs out, the hand empties.
  - Picking another tray slot switches. **Esc** (keyboard) or **B** (gamepad) empties the hand.
  - Esc with an empty hand clears the selection.
  - The last placed part stays selected, so Delete acts on it once the hand is empty.
- **Director camera** (`src/render/director.ts`: pure, unit-tested, render-only so it can never touch the sim):
  - **Master shot:** at Run, a wide frame of the whole machine, further back than before (more padding). Also used again once the run settles.
  - **Action shots:** frame the region where things are moving (the bounding box of every moving body, not the fastest one), further back, from one of several camera angles (small yaw and pitch offsets around the side-on view).
  - **Cuts:** the director holds a shot at least `MIN_SHOT_S` (≈2.2 s). It cuts, instantly and to a *different* angle, when the action nears the edge of the frame. If the action has left the frame completely, it may cut after `MIN_HARD_CUT_S`.
  - **Goal close-up:** when a moving ball is within reach of a goal and heading toward it, the director cuts to a closer shot of the goal and the ball.
  - **Settle:** when nothing has moved for about 1 s, it cuts back to the master shot.
  - **Within a shot:** the camera may drift slowly toward the action's centre (a soft spring with a speed cap), never whipping.
  - **Slower overall:** the ease into Run, the drift, and the ease back on Reset are all gentler. Manual pan/zoom stays as responsive as now and still takes over until the next Run.
- **Text hook:** `render_game_to_text().camera` gains `shot` (`master` / `action` / `goal`), `angle` and `cuts`.

## Out of scope

- Slow-mo on goal hits and other cinematic juice (`/design-game`).
- Replay or timeline camera paths (scrubber milestone).
- Player-chosen camera presets.
- Multi-board room camera flythroughs (ADR-0002 milestone).

## Dependencies

- **Depends on:** milestones 02 (camera, build state) and 03 (gamepad B / Esc behavior).
- **Blocks:** nothing.

## Acceptance criteria

- [x] After placing, the same kind, rotation and material stay in hand while the slot has parts left. The hand empties when the slot runs out. Picking another slot switches. Esc empties the hand and keeps the last placed part selected; a second Esc clears the selection — test: `tests/unit/build-state.test.ts::sticky placement`
- [x] The run starts on a master shot that frames the whole machine further back than milestone 02's fit — test: `tests/unit/director.test.ts::master shot at run start`
- [x] The director never cuts sooner than `MIN_SHOT_S` while the action is still in frame, and cuts (to a different angle) when it leaves — test: `tests/unit/director.test.ts::holds and cuts`
- [x] The director frames all moving bodies and doesn't chase the fastest one: a fast body inside the frame causes no cut — test: `tests/unit/director.test.ts::frames the action, not the fastest body`
- [x] A ball heading for a goal gets a goal close-up — test: `tests/unit/director.test.ts::goal close-up`
- [x] When the machine settles, the director returns to the master shot — test: `tests/unit/director.test.ts::settles to master`
- [x] Within a shot the camera drifts no faster than the cap — test: `tests/unit/director.test.ts::slow drift`
- [x] The master is an establishing shot: on a big machine it cuts in closer after `MASTER_ESTABLISH_S`, and long action shots get fresh angles (coverage), with cuts never closer together than `MIN_SHOT_S` — test: `tests/unit/director.test.ts::establishing master, then closer coverage with fresh angles`
- [x] In the browser:
  - clicking five times with a domino picked places five dominoes
  - a run on `material-lab` with three balls uses at least two camera angles, and every cut is at least `MIN_HARD_CUT_S` after the previous one

  — test: `tests/browser/build-run-reset.mjs::sticky placement`, `::director camera`
- [x] (Playtest 2026-12-01) Sanded wood: a wood ball rolling at 1 m/s on wood keeps more than 0.93 m/s after 2 s; down a 10° wood plank it gains speed at about (5/7)·g·sin 10° (1.1–1.35 m/s after 1 s); felt still stops a 2 m/s ball within 2 m — test: `tests/determinism/materials.test.ts::sanded wood: balls roll freely, driven by gravity`
- [x] (Playtest 2026-12-01) The chute keeps a ball's speed: released at its mouth, a wood ball leaves at ≥ 85% of the ideal rolling speed (≈2.8 m/s), within 20° of level — test: `tests/determinism/fun-parts.test.ts::chute keeps the ball fast`
- [x] (Playtest 2026-12-01) The bell reacts to every strike: a second ball, a gentle 0.25 m/s roll, and a ball knocked into it by another all ring it. A ball resting against it never does, and the goal still counts once — test: `tests/determinism/goals.test.ts::the bell reacts to every strike`
- [x] (Playtest 2026-12-01) Slow balls are never frozen: a wood ball at 0.1 m/s rolls its full free-roll distance, and runs still settle — test: `tests/determinism/materials.test.ts::slow balls keep rolling (no sleeping), and runs still settle`
- [x] Building is quicker and runs are nicer to watch: slower, further back, with readable cuts — verified by user playtest 2026-12-01 ("feels good now")

## Exit condition

User picks dominoes once and clicks a row of them, presses Space, and watches the run play out in a wide shot that cuts between angles as the action moves. A ball heading for the bell gets a close-up.

## Test plan

- **Red first:** `tests/unit/director.test.ts`, the sticky-placement case in `tests/unit/build-state.test.ts`, and the browser cases.
- **Regression:** `npm test` (golden hash unchanged: render and build-state only), and all four browser tests, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition.

## Notes

- Milestone 02 feel decisions #1 and #9 are superseded by this milestone (noted in milestone 02).
- **Director timing:** the director runs on render time, not sim time. Cuts never affect the simulation and are not part of replays.

### Progress log (2026-12-01)

- Red (`test(m08)` commit) → green. 79/79 Node tests, all four browser tests, smoke, and the Chromium golden pass; the golden hash is unchanged.
- **Sticky placement:**
  - `BuildState.press` keeps the held kind, rotation and material until the slot runs out.
  - `cancel` (Esc, and the gamepad's B for a held part) empties the hand first and keeps the selection; a second Esc clears the selection.
  - Setup-only test changes for the new rule:
    - the `placeAt` helper empties the hand after placing
    - the material-swap test presses Esc before swapping the placed part
    - the browser test rotates the plank before placing it and uses Esc
    - the gamepad test reaches the plank with one D-pad press and empties the hand with B
- **Director:** `src/render/director.ts` (pure; covered by `tests/unit/director.test.ts`). The camera controller's `director` mode replaces `fit` and `follow`.
  - Cuts are instant, to a different angle. Angles are yaw/pitch offsets; angle 0 is exactly the build view, so picking is unchanged.
  - Between cuts, the shot drifts at most 0.35 m/s and the camera eases at ω 2.2.
  - Reset eases back at ω 3.5 (was 9). Manual pan/zoom stays at ω 22.
- **Found in live-iterate:** the material-lab master frames the whole board, so the action never left it and the run played as one static shot. Added an **establishing** rule (cut in closer after 2.5 s when the action's own frame is less than 0.75× the master's) and a **coverage** rule (a new angle after 6 s on one action shot). Both are unit-tested.
- **Garage chute → bell run:** master → goal close-up from yaw −14° as the ball approaches the bell → WORKS! → master once settled. Screenshots: `output/iterate/m08-*.png`.

### Playtest 2026-12-01: sanded wood

- **User:** "the changes are good, but the friction on wood is too slow; imagine each wooden part has been smoothly sanded. The balls should roll with little to no resistance; account for gravity."
- **Cause:** milestone 04's rolling resistance decayed a ball's speed in proportion to speed (k·v; wood k = 0.3/s, so 0.3 m/s² at 1 m/s), roughly 20× real sanded wood.
- **Fix:** rolling resistance is now the physical model: a constant deceleration c_rr·g (rolling resistance comes from the normal force, i.e. gravity), with c_rr the mean of the ball's and the surface's coefficient, maxed over touching surfaces.
  - Coefficients: wood 0.002 (sanded), steel 0.001, rubber 0.01, ice 0.0005, golf 0.002, celluloid 0.003, felt 0.3 (still the stopper).
  - Sliding friction is unchanged, so wood blocks still grip.
- **Result:** a wood ball keeps 1 m/s for seconds on the flat, and gravity drives it down slopes at the textbook (5/7)·g·sinθ. Every existing test still passes, including the first-bell solvability test and the golden hash (legacy bodies have no rolling resistance).
- **material-lab:** the wood ball now carries about 1.3 m/s the length of its shelf, like the ice ball; felt still stops it about 0.4 m past its ramp.

### Playtest 2026-12-01: chute too slow

- **User:** "The chute is still too slow."
- **Measured:** released at the mouth, a wood ball left at 1.51 m/s against an ideal of 2.81 m/s (energy conservation for a rolling ball, √(10/7·g·h) over the 0.6 m drop). It sped up for 0.4 s, then slowed while still going downhill.
- **Cause:** 45 separate box colliders. Rapier's contacts catch on the joints between them ("internal edges"), and with the chute's zero bounce, every catch is lost speed. In a plain-Rapier head-to-head, 2° boxes exited at 1.48 m/s and a smooth trimesh with `FIX_INTERNAL_EDGES` at 2.65.
- **Fix:**
  - The chute's physics is now one smooth trimesh (`chuteSurface()`: a vertex every 1° from the angle table, plus the flat exit lip in the same mesh) with `FIX_INTERNAL_EDGES_TWO_SIDED`. Two-sided because a one-sided mesh let a ball thrown at the chute's back pass through.
  - A separate lip box made the ball hop at the junction, which is why the lip is part of the mesh.
  - Placement and rendering still use the segment outline, which lies on the same curve.
- **Result:** exit 2.63 m/s from the mouth (94% of ideal) and 3.23 of 3.27 m/s when dropped in from 20 cm (99%), leaving level. All other tests unchanged, and the golden hash is unchanged.

### Playtest 2026-12-01: the second ball didn't ring the bell

- **User:** "the 2nd wooden ball used that was supposed to ring the bell does not. The ball rolls into the bell, but the bell does not react."
- **Causes:**
  - The ding was tied to the goal event, which fires once per run, so after the first ring the bell ignored everything.
  - The strike test needed the striking body's own approach speed ≥ 0.35 m/s on a *new* contact. A slow ball, or a ball knocked into the bell by another, never rang it.
  - Separately, Rapier's sleeping froze slowly rolling balls (below ~0.1 m/s) a few centimetres short of where they would have rolled on sanded wood.
- **Fix:**
  - Every bell strike is now its own sim event (`takeBellStrikes()` → `bellStruck`). Each strike dings (louder for harder hits) and swings the bell visibly; the goal still fires on the first strike only.
  - A strike is measured from the jolt the bell receives: contact impulse ÷ (mass × (1 + bounce)), which equals the arrival speed for a direct hit. The threshold is 0.12 m/s, with a 0.2 s re-strike gap so one hit counts once. Resting contact (≈ g·dt) never rings it, and knock-ons do.
  - Material bodies no longer sleep (`setCanSleep(false)`). A run counts as settled when every material body has been nearly still (< 5 mm/s, < 0.1 rad/s) for 0.5 s. Legacy (milestone 01) bodies still sleep, so the golden hash is unchanged.
- **Browser check:** a golf ball dropped on the bell dings four times as it bounces (gain 1.00 → 0.28), and a wooden ball rolling into the already-rung bell later gets its own soft ding.
