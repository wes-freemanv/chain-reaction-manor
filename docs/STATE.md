# Session state

## Last updated

2026-11-29 by Claude (scaffold + milestone-planning session)

## Current phase

**development**

## Current milestone

[01 — Sim core runs deterministically on the 2.5D plane](milestones/01-deterministic-sim-core.md): **in-progress**. 8/10 AC done. Open: Firefox manual check and smoothness playtest, both waiting on the user.

## Last action

Implemented milestone 01, with red tests committed first:
- sfc32 PRNG, generated angle table, integer-mm part specs.
- ID-ordered `buildWorld` with plane lock, `Sim` with checkpoint snapshots, SHA-256 golden hash (step 1200 = `6c5173a6…`).
- Render interpolation, dev HUD, R rebuild.
- ESLint/Prettier with the `sim/` determinism rules. TypeScript went from 7.0 to 6.0.3 (user decision; typescript-eslint needs < 6.1).

Results: Node and headless Chromium 158 match the golden hash. Automated Firefox is blocked by dev-machine RAM. The user chose a manual Firefox check, so `tests/browser/determinism.html` now self-reports ✓/✗.

## Next step

1. User: Firefox manual check (open the determinism page in Firefox on another device and confirm ✓ PASS).
2. User: smoothness playtest of `npm run dev` at 60 Hz+, and the exit condition (watch the run, press R, confirm the HUD shows ✓ golden).
3. Then tick the two ACs, set milestone 01 to done, and start milestone 02.

## Blockers

none

## Notes for next session

- Git repo initialized on `main` with two commits: the scaffold and the AGENTS.md/CLAUDE.md bootstrap. No remote yet.
- **Low-RAM dev machine** (~2.7 GB total, ChromeOS Linux container, `/tmp` is RAM-backed tmpfs). Use `npm install --no-audit --no-fund --maxsockets=2`, since a plain install was OOM-killed once. There's no system Chrome and no `unzip`. Browser test profiles go in `~/.cache/crm-browser-profiles`, never `/tmp`. Firefox 161 is at `~/.cache/firefox-release/firefox/firefox` but too RAM-starved to automate. Headless Chrome for Testing 158 lives at `~/.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell`.
- Rapier's determinism guide warns that `Math.sin`/`cos` etc. are not cross-platform deterministic. Captured in `docs/tech.md`; it matters for part rotations and Robustness jitter.
- Planned first milestones (confirm during milestone planning): (1) deterministic sim core + golden-hash cross-browser test + 2.5D plane lock; (2) build/run/reset loop with mouse+keyboard+gamepad input; (3) Garage parts and materials + first levels; (4) scoring (medals, Robustness seal, replay codes); (5) `/design-game` polish + procedural audio; (6) Electron desktop wrapper.
- The user explicitly asked for the `/design-game` pass for a smooth, visually satisfying look. It's in the backlog under Polish.
