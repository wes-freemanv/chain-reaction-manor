# Milestone 06: We can author a level in an in-game builder and play it

## Status

done (2026-11-30)

## Objective

A dev level builder (`?editor`, or `#editor` on hosted builds) so the user and Claude can vibecode levels together. The user arranges props, start objects and goals in the game, sets the player's tray, test-runs the level, and saves it. **Save** writes a readable `src/levels/<id>.level.json` straight into the project (dev server). Claude can read and edit that file, and the game picks it up at `?level=<id>`. Freestyle mode (07) will reuse this editor for players. This comes now because the Garage's real levels (and everything after) are authored with it.

## Scope

- **Level file format** (`src/levels/level-io.ts`): `serializeLevel` / `parseLevel`.
  - JSON with a fixed key order and one part per line, so diffs and hand edits stay readable.
  - Shape: `{ id, name, parts: PartSpec[], tray: TraySlot[] }`, integers only.
  - `parseLevel` validates with readable errors:
    - id `^[a-z0-9-]+$`
    - part ids 1..999 and unique
    - known part types and the fields each needs
    - integers everywhere
    - known materials
    - tray kinds known, counts ≥ 0, material allowlists within the kind's materials
- **Loader:** `src/levels/json-levels.ts` registers every `src/levels/*.level.json` at build time (Vite `import.meta.glob`, browser only). Invalid files are skipped with a console warning naming the file and errors.
- **Editor mode** (`?editor`, `?editor&level=<id>` to edit an existing level, or `#editor` / `#editor=<id>`):
  - The same Game/BuildState, over an empty level, with an **editor tray** holding every part kind, unlimited. That includes the goal kinds **bell** and **cup**, which are editor-only.
  - The level being edited is loaded as editable parts. `kindOf(spec)` maps any spec back to its kind; a static box of any size is a `plank`.
  - **Resize** (editor only): `[` / `]` change a fixed plank's width by 10 mm, and Shift+`[` / `]` its height (5 mm minimum). Resizes that would overlap are refused. This covers floors, walls, shelves and ledges.
  - **Side panel:**
    - level id and name
    - tray table (count, material allowlist per kind)
    - **Save to project** (dev server only)
    - **Copy JSON**, and **Load** (paste JSON)
    - a validation line
  - Space / R test-run the level exactly as a player would. Goals placed in the editor count, so WORKS! shows.
  - **Export** renumbers parts 1..n in their current ID order.
  - Typing in the panel never triggers game keys.
- **Save endpoint:** a dev-only Vite plugin (`vite.config.ts`) handles `POST /__levels/save`. It validates the body with `parseLevel` and writes only `src/levels/<id>.level.json`. The id regex prevents path tricks. It doesn't exist in production builds; there the panel offers Copy JSON instead.
- **First authored level:** `src/levels/first-bell.level.json` ("Ring the bell"), made in the editor, as the proof.

## Out of scope

- Player-facing editor polish, sharing codes, Freestyle mode (07).
- Multi-board rooms (ADR-0002, later milestone).
- Undo/redo (backlog).
- Gamepad editor controls (milestone 03).
- Level select menu / progression (later).

## Dependencies

- **Depends on:** milestone 05 (goals and the full Garage part set).
- **Blocks:** Garage levels 1–8, Freestyle mode (07).

## Acceptance criteria

- [x] `serializeLevel` → `parseLevel` round-trips `garage-test`, `material-lab` and a level holding every part type (with materials and a density override) exactly — test: `tests/unit/level-io.test.ts::round trip`
- [x] Invalid levels are rejected with a readable error naming the problem: bad level id, duplicate or out-of-range part id, non-integer field, unknown type, missing size field, unknown material, unknown tray kind, a tray material the kind can't use — test: `tests/unit/level-io.test.ts::validation`
- [x] Every committed `src/levels/*.level.json` parses — test: `tests/unit/level-io.test.ts::committed level files parse`
- [x] Authored levels stay solvable: `first-bell` gives no Works with nothing placed, and Works with a known two-plank solution — test: `tests/determinism/levels.test.ts`
- [x] `kindOf` maps every catalog part (and any static box) back to its kind. An editor loaded with a level and exported again gives the same level, with parts renumbered 1..n in ID order — test: `tests/unit/editor.test.ts::load and export round trip`
- [x] Resize changes a plank's width/height in 10 mm steps, is refused when it would overlap, and does nothing to loose parts — test: `tests/unit/editor.test.ts::resize`
- [x] Goals placed in the editor count for Works on a test run — test: `tests/unit/editor.test.ts::editor goals count`
- [x] In the browser: open `?editor`, place a plank, a ball and a bell, set a tray, and Save. The file appears in `src/levels/`, and `?level=<id>` loads it with the same parts and tray, playable through Run → Reset. Typing in the id field doesn't trigger game keys — test: `tests/browser/editor.mjs`
- [x] Authoring a level feels quick, and the saved file is easy to read and hand-edit — verified by user playtest 2026-11-30 ("feels good now")

## Exit condition

User opens `?editor`, builds a small level with a bell goal and a 3-part tray, and presses Save. They reload `?level=<id>` and play it. Claude then reads the saved file, makes a tweak by hand, and the user sees it in the game.

## Test plan

- **Red first:** the unit tests above, and `tests/browser/editor.mjs` (cleans up its saved file).
- **Regression:** `npm test` (golden hash unchanged), `npm run test:browser`, `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition with `npm run dev`. The hosted page shows the editor at `#editor` with Copy JSON (no Save).

## Notes

- **Level files are the vibecoding surface:** keep the format human-readable and stable. Changing it needs a migration note here.
- Level-part IDs stay 1..999 (player parts start at 1000), so an exported level has at most 999 parts.

### Progress log (2026-11-30)

- Red (`test(m06)` commit) → green.
  - 62/62 Node tests, `test:browser` (now both the build-run-reset and editor tests), smoke, and the Chromium golden all pass; the **golden hash is unchanged**.
  - Merged in first: another Claude session's milestone 05 commits (balsa dominoes with a `density` override, and the bell ding). The level format carries `density`.
- **Editor layout:** the panel gets its own column (`body.editor`) and the board uses the rest. The first version overlaid the board and covered its right side, so the bell couldn't be placed there. The panel shows Save and Copy above the tray table, so they stay on screen. The editor tray shows ∞.
- **Routing:**
  - `?editor` opens a blank level (floor + end walls), and `?editor&level=<id>` / `#editor=<id>` opens an existing level.
  - HUD links use query form when the page has a query (dev), because `?level` beats the hash.
  - Save rewrites the URL to `?editor&level=<id>`, so Vite's reload after the new file lands reopens the same level.
- **Save endpoint** (`vite.config.ts`, dev only): it validates with `parseLevel` and refuses bad ids (e.g. `Bad/../x` → 400), so it can only write `src/levels/<id>.level.json`.
- **`first-bell` "Ring the bell"** was authored in the editor via real mouse and keyboard input:
  - a steel ball on a high shelf, a 500 mm wall mid-floor, and the bell by the right wall
  - player tray: 2 planks (wood/steel/ice), 4 dominoes, 1 bumper
  - Checked headlessly: nothing placed → the ball stops at the wall; one plank → miss; two shallow planks → rings (two different layouts work). Locked in by `tests/determinism/levels.test.ts`.
- **Screenshots:** `output/iterate/m06-*.png`.
