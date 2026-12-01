# Milestone 09: Player plays through the Garage's levels, with progress saved

## Status

done (2026-12-01)

## Objective

Turn the toy into a game. The user chose this next on 2026-12-01 ("yes implement 09: Levels + progress"). The game opens on a **level-select screen** listing the Garage's levels in order. Each level unlocks when the previous one is solved, and solving one shows a **level-complete panel** with Next level and Retry. Progress is saved in the browser, so it survives a reload. Six Garage levels follow the gameplan's four-beat rhythm (introduce → develop → twist → master). They are authored as level files (milestone 06), and each one ships with a test proving it's unsolved with nothing placed and solvable with a known machine.

Also from the same message: *"once the machine is set in motion, take away the items menu, because it blocks out the camera shots."* The parts tray hides while a run plays.

## Scope

- **Tray hides during runs:** it slides away when Run starts and returns on Reset.
- **Garage levels** (`src/levels/garage/*.level.json`, order in `src/levels/garage.ts`):
  1. **Bridge the gap** (introduce planks): a ball on a long high shelf, the bell on a lower shelf across an 800 mm gap. Tray: 1 plank.
  2. **Ring the bell** (develop, the existing `first-bell`): over a wall with two planks.
  3. **Domino effect** (introduce dominoes): the ball rolls off a shelf 200 mm up; a 60 mm step keeps it from the bell. Dominoes struck near the top topple forward and up the step. Tray: 10 dominoes.
  4. **Into the cup** (introduce the cup and funnel): a ball dropped high on the left must come to rest in a cup on the floor. Tray: 1 plank, 1 funnel.
  5. **Spring board** (twist, introduce the bumper): the bell sits on a shelf higher than the ball starts, so only a bumper's kick gets it there. Tray: 1 bumper, 2 planks.
  6. **Chain reaction** (master, capstone): a bell *and* a cup. A steel ball drops onto a felt mat that stops slow balls, so only the chute's speed carries it across to the bell. A golf ball needs a plank and the funnel to reach the cup. Tray: chute, 2 planks, funnel, 4 dominoes, bumper.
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

- [x] The tray hides when a run starts and returns on Reset — test: `tests/browser/levels.mjs::tray hides during runs`
- [x] Progress: level 1 is always unlocked, level n unlocks when n−1 is solved, solved levels persist across store instances, and corrupt or blocked storage reads as nothing solved — test: `tests/unit/progress.test.ts`
- [x] Every Garage level parses, is listed in order, gives no Works with nothing placed, and gives Works with its known solution — test: `tests/determinism/levels.test.ts::garage levels`
- [x] In the browser:
  - the select screen shows level 1 unlocked and the others locked
  - playing level 1 with its solution shows the level-complete panel
  - Next level opens level 2, and the select screen then shows level 1 solved and level 2 unlocked
  - a reload keeps that progress

  — test: `tests/browser/levels.mjs`
- [x] The levels teach their parts and are fun to solve — verified by user playtest 2026-12-01 ("feels good now")

## Exit condition

User opens the game, sees the Garage level list, solves level 1, is taken to level 2 with level 1 marked solved, reloads, and finds their progress intact.

## Test plan

- **Red first:** `tests/unit/progress.test.ts`, the garage-levels case in `tests/determinism/levels.test.ts`, and `tests/browser/levels.mjs`.
- **Regression:** `npm test` (golden hash unchanged), all browser tests, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition on the hosted page.

## Notes

- Each level is designed headlessly first: lay it out, check that nothing placed fails, then search placements for a solution. The solution is kept in the level test, so physics tuning that breaks a level fails CI.

### Progress log (2026-12-01)

- Red (`test(m09)` commit) → green. 86/86 Node tests, all five browser tests (new `levels.mjs`), smoke, and the Chromium golden pass; the golden hash is unchanged.
- **Level design** (headless, scripted searches; known solutions are locked in `tests/determinism/levels.test.ts`):
  - **Bridge the gap:** with nothing placed the ball drops into the gap; 64 plank placements bridge it (forgiving on purpose).
  - **Domino effect** took three tries:
    1. A wall can't be crossed by dominoes: they lean on it.
    2. A ball rolling on the floor hits a 200 mm domino 40 mm up and it falls *backward*: the base is kicked out.
    3. Final: the ball runs along a shelf 200 mm up and strikes the first domino near its top; a 60 mm step stops the ball but not a falling domino. 8–11 dominoes work.
  - **Into the cup:** the funnel alone never works; 51 plank-plus-funnel layouts do.
  - **Spring board:** planks alone never work (the bell's shelf is higher than the start); 19 bumper placements do.
  - **Chain reaction:** each half alone gives no Works; the chute + plank + funnel layout gives Works with both goals.
- **Routes:** the default route is now the level-select screen. `npm run smoke` checks it, then boots `?level=garage-test`. HUD: "◀ Levels" for everyone; dev builds also list every level.
- **Level-complete panel:** shown on Works in a Garage level, with Next / Retry (R) / Levels. Progress is saved under `crm.progress.v1`.
- **Tray:** slides away during runs and returns on Reset.
- **Level files:** `src/levels/**/*.level.json` is now in `.prettierignore`. An earlier blanket `prettier --write src` had reflowed `first-bell.level.json`; it was rewritten in the canonical one-part-per-line format.
