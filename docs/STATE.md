# Session state

## Last updated

2026-11-29 by Claude (milestone 02 session)

## Current phase

**development**

## Current milestone

- [02 — Build, run and reset with mouse and keyboard](milestones/02-build-run-reset-mouse-keyboard.md): **in-progress**, 11/13 AC. Open: the two user-playtest ACs (feel, camera).
- [01](milestones/01-deterministic-sim-core.md): still **in-progress**, 9/10. Open: Firefox manual check (`~/determinism-check.html`).

## Last action

Planned milestone 02 in plan mode, plus a 10-question feel Q&A with the user (decisions recorded in the milestone Notes). Then implemented it red → green:
- `src/core` (event bus, events, actions) and `src/game` (mode FSM with arming, `BuildState`, headless `Game`).
- Placement SAT math and the part catalog. Levels `garage-test` (now with end walls) and `domino-run`.
- Keyboard/mouse input, a camera controller (fit on Run, follow the action, ease back on Reset), the scene rework (ghost tint, shake, rotation tween), the tray bar and the HUD.

Results:
- `npm test` 27/27.
- `npm run test:browser` passes.
- `npm run smoke` passes: boot plus the domino-run golden twice via Run/Reset.
- The milestone 01 golden hash is unchanged.

Results: Node and headless Chromium 158 match the golden hash. Automated Firefox is blocked by dev-machine RAM. The user chose a manual Firefox check, so `tests/browser/determinism.html` now self-reports ✓/✗.

## Next step

1. User playtest of milestone 02's exit condition and feel (see the milestone's "Exit condition" and the two playtest ACs). Feed any feel tweaks back into the milestone.
2. User: Firefox check for milestone 01.
3. Then mark 01 and 02 done and start milestone 03 (gamepad).

## Blockers

none

## Notes for next session

- Git repo initialized on `main` with two commits: the scaffold and the AGENTS.md/CLAUDE.md bootstrap. No remote yet.
- **Low-RAM dev machine** (~2.7 GB total, ChromeOS Linux container, `/tmp` is RAM-backed tmpfs). Use `npm install --no-audit --no-fund --maxsockets=2`, since a plain install was OOM-killed once. There's no system Chrome and no `unzip`. Browser test profiles go in `~/.cache/crm-browser-profiles`, never `/tmp`. Firefox 161 is at `~/.cache/firefox-release/firefox/firefox` but too RAM-starved to automate. Headless Chrome for Testing 158 lives at `~/.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell`.
- Rapier's determinism guide warns that `Math.sin`/`cos` etc. are not cross-platform deterministic. Captured in `docs/tech.md`; it matters for part rotations and Robustness jitter.
- Planned first milestones (confirm during milestone planning): (1) deterministic sim core + golden-hash cross-browser test + 2.5D plane lock; (2) build/run/reset loop with mouse+keyboard+gamepad input; (3) Garage parts and materials + first levels; (4) scoring (medals, Robustness seal, replay codes); (5) `/design-game` polish + procedural audio; (6) Electron desktop wrapper.
- The user explicitly asked for the `/design-game` pass for a smooth, visually satisfying look. It's in the backlog under Polish.
