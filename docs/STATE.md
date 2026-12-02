# Session state

## Last updated

2026-12-01 by Claude (milestone 11 session, cloud container)

## Current phase

**development**

## Current milestone

- [12 — 3D room framework](milestones/12-3d-room-framework.md): **in-progress** (branch `m12-3d-rooms`, PR open). All automated ACs pass; waiting on the user playtest (`?level=room-test`). Rooms plan: [ADR-0003](architectural-decisions/0003-full-3d-rooms.md).
- [11 — Run timeline](milestones/11-run-timeline.md): **done** (playtest passed 2026-12-01). Merged (PR 11).
- [10 — Medals](milestones/10-medals.md): **done** (playtest passed 2026-12-01). Merged (PR 10).
- [09 — Garage levels and progress](milestones/09-garage-levels-and-progress.md): **done** (playtest passed 2026-12-01). Merged (PR 9).
- [08 — Sticky placement and director camera](milestones/08-sticky-placement-and-director-camera.md): **done** (playtest passed 2026-12-01, with sanded wood, fast chute and bell-on-every-hit fixes). Merged (PR 8).
- [03 — Gamepad](milestones/03-gamepad-first-class.md): **done** (2026-12-01). Merged (PR 7).
- [07 — Freestyle](milestones/07-freestyle.md): **done** (playtest passed 2026-11-30). Merged to `main` (PR 6).
- [06 — Dev level builder](milestones/06-dev-level-builder.md): **done** (playtest passed 2026-11-30). Merged to `main` (PR 5).
- [05 — Fun parts and goals](milestones/05-fun-parts-and-goals.md): **done** (playtest passed 2026-11-30, friction and positioning confirmed). Merged to `main` (PR 4).
- [04](milestones/04-materials-and-ball-family.md): **done** (playtest passed 2026-11-30; ping-pong hit tuned to quadratic drag).
- [01](milestones/01-deterministic-sim-core.md): still **in-progress**, 9/10. Open: the manual Firefox check (`tests/browser/determinism.html` self-reports ✓/✗).
- [02](milestones/02-build-run-reset-mouse-keyboard.md): **done**.
- Planned next: milestone planning for scoring, Garage levels and the 3D room (ADR-0002).

## Last action

- **Milestone 12, the 3D room framework:**
  - full 3D physics in rooms, with walls from the room bounds
  - 3D placement through a Rapier query world (drop onto surfaces, lift, turn, 5° tilt)
  - a top-down room camera with focus areas and orbit; the director films runs in 3D
  - the `room-test` level with a known one-ramp solution
  - the 3D `tabletop` golden, checked in Node and Chromium; the Garage golden is unchanged
- **Rooms plan (user 2026-12-01/02):** after the 2.5D Garage tutorial, the game moves to full 3D rooms (ADR-0003), with a top-down build view, focus areas, per-room goals and unlocks. The omelet room and Vehicles were withdrawn as add-ons for after the core gameplay (backlog). PR 12 merged.
- **Milestone 11 closed** (PR 11 merged).
- **Milestone 11 run timeline:** every run is recorded step by step (`src/game/timeline.ts`). Space pauses, the scrubber bar drags to any recorded moment, `,` / `.` step (Shift ½ s), `T` slow motion ¼×, and gamepad LT/RT scrub with Y for slow-mo. Resuming replays to the frontier, then continues live. Events fire once. The sim is unchanged and the golden hash is unchanged.
- **Milestone 10 closed** (PR 10 merged).
- **Milestone 10 medals:**
  - part costs and per-level Elegance budgets
  - Spectacle scored in the sim (chain links, transfer types, airtime)
  - the Robustness seal (20 seeded nudged re-runs in a Web Worker)
  - medals on the level-complete panel, the select cards and in saved progress
  - targets measured from scripted searches
- **Milestone 09 closed** (PR 9 merged).
- **Milestone 09:** level-select front door, six Garage levels (bridge-the-gap, first-bell, domino-effect, into-the-cup, spring-board, chain-reaction; order in `src/levels/garage.ts`), each with a locked-in known solution; progress saved in the browser (`src/game/progress.ts`); level-complete panel; the tray hides during runs. Milestones 03 and 08 closed and merged (PRs 7, 8).
- **Milestone 08 (user feedback 2026-12-01):** sticky placement (the picked part stays in hand until the slot runs out; Esc / B empties it), and the director camera (`src/render/director.ts`): establishing master shot, closer action coverage from several angles with instant cuts held at least 2.2 s, goal close-ups, back to master on settle, slow drift and gentler easing.
- **Milestone 03 gamepad (red → green):** stick cursor with radial deadzone and soft snap, full button map (A place/grab, B delete, X material, Y free, LB/RB and LT/RT rotate, D-pad tray and zoom, Start/Back), trigger zoom modifier, disconnect-safe drags, and prompts that follow the device (Xbox / PlayStation glyphs).
- **Milestone 07 closed** (PR 6 merged).
- **Milestone 07 (red → green):**
  - Freestyle mode (`?freestyle` / `#freestyle`, HUD button): every part unlimited, goals included, plank resize
  - My devices panel saving to the browser (`src/game/device-store.ts`)
  - share codes `CRM1.…` (`src/levels/share-code.ts`)
- **Milestone 06 closed** (PR 5 merged).
- **Milestone 06 (red → green):**
  - level file format with validation (`src/levels/level-io.ts`)
  - `*.level.json` loader
  - editor mode (`?editor`): every part kind including goals, plank resize with `[` / `]`, and a side panel with id, name, player tray, Save, Copy and Load
  - dev-only save endpoint (`vite.config.ts`)
  - the first authored level, `first-bell` ("Ring the bell"), with a solvability test
- **Bell ding (user request):** `goalHit` now carries the strike speed, and `src/audio/` plays a procedural brass-bell ding, louder, longer and brighter for harder hits (`BELL_LOUD_MPS` = 3 m/s is full volume). Dev hook `window.sfx_log()`. Milestone 05 closed after the user's playtest. The `add-audio` skill could not be installed in this container (blocked); the ding follows the gameplan's audio direction instead.

- **Playtest 2 fix:** a golf ball didn't tip a domino (280 g domino, 46 g ball hitting 21 mm up; it needed ~2 m/s). Parts can now carry an integer `density` override; dominoes use `DOMINO_DENSITY` = 160 (balsa), so a golf ball at 1 m/s tips one. Golden hash unchanged. Hosted playtest page republished. This session could not push to GitHub: the commit was handed to the user as a patch.

- **Milestone 05 playtest fixes:**
  - Rapier dropped sliding friction under the full plane lock. Material bodies now lock X/Y rotation only, with z pinned in the sim.
  - 10 mm grid, plus surface snap for loose parts.
  - Chute: 2° segments, no bounce, an exit lip.
  - Slick celluloid keeps ping-pong zippy.
- **Milestone 05 (red → green):** compound part shapes (`src/sim/shapes.ts`), bumper, funnel and chute parts, bell and cup goals (`src/sim/triggers.ts`), `goalHit` / `runEnded.works`, the WORKS! banner, goal glow, and a bell in `garage-test`.
- **Milestone 04 closed:** the playtest passed. The ping-pong hit was too slow, fixed with quadratic air drag (PR 3). Added `#level` links and the HUD level picker (PR 2). The hosted playtest page is at https://claude.ai/artifact/KBjbggm3aKTwkYkekEy5CF.

Earlier this session:


- Installed the game-creator `make-game` skill into the project (`.agents/skills/make-game`, symlinked from `.claude/skills/`). Ran session-start → scope triage → milestone planning in plan mode.
- **User decisions:**
  - Order: materials → parts + goals → level builder → freestyle, with gamepad after.
  - The 3D room is made of 2.5D boards ([ADR-0002](architectural-decisions/0002-3d-room-of-2-5d-boards.md)).
  - The level builder is a dev tool first.
  - Toy cars are called "Vehicle".
  - Golf and ping-pong balls added; ping-pong balls get shoved around by heavier parts.
- **Docs:** the gameplan gained a Materials table and a "Later in the game" section, and the anti-goal was amended. The backlog gained Vehicles + tracks, the multi-board room and the "more fun" item. The level editor was promoted to 06 and the sandbox to Freestyle 07.
- **Implemented milestone 04 red → green:**
  - The material table and Multiply pair rule.
  - Rolling resistance.
  - Hollow ping-pong with air drag.
  - Six part kinds (file-per-part).
  - Tab / Shift+Tab / right-click material swap.
  - Material looks and tray labels.
  - The `material-lab` level.

## Next step

0. **User playtest** of milestone 12 on `room-test`: look around the focus areas (F), place a ramp on the table, turn it (Q/E) and tilt it (Z/C), run, and steer the shelf ball into the bell.

0. **User playtest** of milestone 11: run a machine, pause mid-chain, drag back to watch a domino fall again, step with `,` / `.`, toggle `T`, and resume to the end.

0. **User playtest** of milestone 03 with a real controller: build the ball-and-ramp machine with the pad only, Start to run, Back to reset, then move the mouse and see the prompts switch.

0. User: listen to the ding on the hosted page; tune `BELL_*` in `src/audio/bell.ts` if needed. Merge PR 4 (milestone 05) to `main`.

1. **User playtest** of milestone 05 (hosted build or `npm run dev`, `?level=garage-test`): build ball → chute → bumper → bell and see WORKS!. Tuning lives in `src/sim/constants.ts` (`BUMPER_KICK_MPS`, `BELL_STRIKE_SPEED_MPS`, `CUP_*`).
2. User: the Firefox check for milestone 01.
3. Then mark 05 done and start milestone 06 (dev level builder).

## Blockers

none

## Notes for next session

- Milestone 04 is merged to `main` (PRs 1–3). Milestone 05 is on branch `m05-fun-parts-goals` (PR open).
- **Cloud container:** Chrome is at `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`. Set `CHROME_PATH` to it for `npm run smoke`, `test:browser` and `test:determinism`. The CDP launchers add `--no-sandbox` only when running as root.
- **Low-RAM ChromeOS dev machine** (user's own): ~2.7 GB total, `/tmp` is RAM-backed. Use `npm install --no-audit --no-fund --maxsockets=2`. Chrome for Testing is at `~/.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell`, Firefox at `~/.cache/firefox-release/firefox/firefox`.
- **Golden hash:** specs without `mat` use the milestone 01 primitive tuning. Never add `mat` to `src/sim/fixtures/domino-run.ts` without a deliberate `golden:update`.
- **Material swap:** right-click now swaps material; Esc cancels.
- The `/design-game` visual pass is in the backlog under Polish (user request 2026-11-29).
