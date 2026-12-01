# Milestone 09: Player plays through the Garage's levels, with progress saved

## Status

in-progress

## Objective

Turn the toy into a game. The user chose this next on 2026-12-01 ("yes implement 09: Levels + progress"). The game opens on a **level-select screen** listing the Garage's levels in order. Each level unlocks when the previous one is solved, and solving one shows a **level-complete panel** with Next level and Retry. Progress is saved in the browser, so it survives a reload. Six Garage levels follow the gameplan's four-beat rhythm (introduce → develop → twist → master). They are authored as level files (milestone 06), and each one ships with a test proving it's unsolved with nothing placed and solvable with a known machine.

Also from the same message: *"once the machine is set in motion, take away the items menu, because it blocks out the camera shots."* The parts tray hides while a run plays.

## Scope

- **Tray hides during runs:** it slides away when Run starts and returns on Reset.
- **Garage levels** (`src/levels/garage/*.level.json`, order in `src/levels/garage.ts`):
  1. **Bridge the gap** (introduce planks): a ball on a high shelf, the bell on a lower shelf across a gap. Tray: 1 plank.
  2. **Ring the bell** (develop, the existing `first-bell`): over a wall with two planks.
  3. **Domino effect** (introduce dominoes): the ball can't reach the bell, but a domino chain can.
  4. **Into the cup** (introduce the cup and funnel): a ball dropped off-centre must end up resting in a cup.
  5. **Spring board** (twist, introduce the bumper): the bell sits high; only a bumper's kick gets the ball there.
  6. **Chain reaction** (master, capstone): a bell *and* a cup, using the chute, dominoes and a bumper.
- **Progress store** (`src/game/progress.ts`), the same guarded `localStorage` pattern as the device store:
  - records solved levels
  - level 1 is always unlocked; level n unlocks once level n−1 is solved
  - corrupt or blocked storage reads as "nothing solved" and never breaks the game
- **Level-select screen** (no route, `?levels` or `#levels`):
  - a card per Garage level with its number, name, and solved / unlocked / locked state; locked cards can't be opened
  - below: Freestyle, plus a "Workshop" row for the test benches
  - in a level, the HUD gets a **Levels** button back to the select screen
- **Level complete:** when a run earns Works, the level is saved as solved and a panel offers **Next level** (when there is one), **Retry** (Reset), and **Levels**.
- **Text hook:** `screen` (`select` / `level` / `freestyle` / `editor`), `progress` (solved ids), `trayHidden`.

## Out of scope

- Medals: Elegance, Spectacle, the Robustness seal (milestone 10).
- The Garage "coming alive" sequence on completion (`/design-game`).
- Levels 7–10 (later, with the editor).
- Cloud saves (no servers in v1).

## Dependencies

- **Depends on:** milestones 05 (goals), 06 (level files and editor) and 08 (camera, tray).
- **Blocks:** milestone 10 (medals are per level).

## Acceptance criteria

- [ ] The tray hides when a run starts and returns on Reset — test: `tests/browser/levels.mjs::tray hides during runs`
- [ ] Progress: level 1 is always unlocked, level n unlocks when n−1 is solved, solved levels persist across store instances, and corrupt or blocked storage reads as nothing solved — test: `tests/unit/progress.test.ts`
- [ ] Every Garage level parses, is listed in order, gives no Works with nothing placed, and gives Works with its known solution — test: `tests/determinism/levels.test.ts::garage levels`
- [ ] In the browser:
  - the select screen shows level 1 unlocked and the others locked
  - playing level 1 with its solution shows the level-complete panel
  - Next level opens level 2, and the select screen then shows level 1 solved and level 2 unlocked
  - a reload keeps that progress

  — test: `tests/browser/levels.mjs`
- [ ] The levels teach their parts and are fun to solve — verified by user playtest

## Exit condition

User opens the game, sees the Garage level list, solves level 1, is taken to level 2 with level 1 marked solved, reloads, and finds their progress intact.

## Test plan

- **Red first:** `tests/unit/progress.test.ts`, the garage-levels case in `tests/determinism/levels.test.ts`, and `tests/browser/levels.mjs`.
- **Regression:** `npm test` (golden hash unchanged), all browser tests, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition on the hosted page.

## Notes

- Each level is designed headlessly first: lay it out, check that nothing placed fails, then search placements for a solution. The solution is kept in the level test, so physics tuning that breaks a level fails CI.
