# Session state

## Last updated

2026-11-30 by Claude (milestone 04 session, cloud container)

## Current phase

**development**

## Current milestone

- [04 — Materials and the ball family](milestones/04-materials-and-ball-family.md): **in-progress**, 8/10 AC. Open: the two user-playtest ACs (materials readable at a glance; swapping is visible and fun).
- [01](milestones/01-deterministic-sim-core.md): still **in-progress**, 9/10. Open: the manual Firefox check (`tests/browser/determinism.html` self-reports ✓/✗).
- [02](milestones/02-build-run-reset-mouse-keyboard.md): **done** (playtest passed 2026-11-30).
- Planned next, in order: [05 fun parts and goals](milestones/05-fun-parts-and-goals.md) → [06 dev level builder](milestones/06-dev-level-builder.md) → 07 Freestyle (to be written once 06 ships) → [03 gamepad](milestones/03-gamepad-first-class.md) (reordered by the user).

## Last action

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

1. **User playtest** of milestone 04 at `?level=material-lab` and `garage-test` (exit condition in the milestone). Feed back any tuning, such as rolling rates, bounce and ping-pong drag, all in `MATERIAL_TABLE` (`src/sim/constants.ts`).
2. User: the Firefox check for milestone 01.
3. Then mark 04 done and start milestone 05 (springs, funnels, chutes, bell/cup goals, Works).

## Blockers

none

## Notes for next session

- Work is on branch `m04-materials-ball-family`, not yet merged to `main`. The 2026-11-30 cloud session could not push (no Claude GitHub App write access). The commits were shipped as `chain-reaction-manor-m04.bundle`; apply them with `git fetch <bundle> m04-materials-ball-family`.
- **Cloud container:** Chrome is at `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`. Set `CHROME_PATH` to it for `npm run smoke`, `test:browser` and `test:determinism`. The CDP launchers add `--no-sandbox` only when running as root.
- **Low-RAM ChromeOS dev machine** (user's own): ~2.7 GB total, `/tmp` is RAM-backed. Use `npm install --no-audit --no-fund --maxsockets=2`. Chrome for Testing is at `~/.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell`, Firefox at `~/.cache/firefox-release/firefox/firefox`.
- **Golden hash:** specs without `mat` use the milestone 01 primitive tuning. Never add `mat` to `src/sim/fixtures/domino-run.ts` without a deliberate `golden:update`.
- **Material swap:** right-click now swaps material; Esc cancels.
- The `/design-game` visual pass is in the backlog under Polish (user request 2026-11-29).
