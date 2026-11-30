# Milestone 06: We can author a level in an in-game builder and play it

## Status

planned

## Objective

A dev-only level builder (`?editor`) so the user and Claude can vibecode levels together. The user arranges props, start objects, goals and the tray in the game. Export writes a plain level file to `src/levels/` that Claude can read and edit, and import loads it back. Later, the Freestyle mode (07) reuses the same editor for players, with limits.

## Scope

- `?editor` mode:
  - Every catalog part, including goals and level-only props, is placeable as a **level** part (ID 1..999), and its material can be swapped.
  - Edit the tray (kinds, counts, material allowlists) and the level name/id.
  - Test-run with the normal Run/Reset.
- **Export:**
  - Copy to the clipboard and download a `<id>.level.json`, in the `LevelDef` shape, integers only.
  - A tiny loader registers every JSON in `src/levels/` at build time (Vite `import.meta.glob`).
- **Import:** paste JSON, or `?editor&level=<id>` to edit an existing level.
- Schema validation of level files: integer fields, known kinds/materials, unique IDs.

## Out of scope

- Player-facing polish and sharing codes (Freestyle 07 / replay codes).
- Multi-board rooms (ADR-0002, later milestone).
- Undo/redo (backlog).

## Dependencies

- **Depends on:** milestone 05 (goals and the full Garage part set).
- **Blocks:** Garage levels 1–8, Freestyle mode (07).

## Acceptance criteria

- [ ] Export → import round-trips a level exactly — test: `tests/unit/level-io.test.ts::round trip`
- [ ] Invalid level files are rejected with a readable error — test: `tests/unit/level-io.test.ts::validation`
- [ ] A `.level.json` dropped in `src/levels/` is playable at `?level=<id>` — test: `tests/browser/editor.mjs`
- [ ] Authoring a level feels quick — verified by user playtest

## Exit condition

User opens `?editor`, builds a small level with a bell goal and a 3-part tray, exports it, and saves the file to `src/levels/`. Reloading `?level=<id>` makes it playable.

## Test plan

Red-first unit tests for level IO, plus a CDP editor test. Regression: `npm test`, `npm run test:browser`.

## Notes

The level file format is the vibecoding surface. Keep it human-readable and stable.
