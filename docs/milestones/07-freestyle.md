# Milestone 07: Player can build their own devices in Freestyle, keep them and share them

## Status

done (2026-11-30)

## Objective

Freestyle mode, as the user asked on 2026-11-30 ("there should be a freestyle option for players to create their own devices"). It is a sandbox for players:
- an open Garage board with every part unlimited, including bell and cup goals, so players can set their own challenges
- the editor's plank resizing
- normal Run/Reset

Players can save devices in their browser, load them back, and share them as a **share code**: a short text string that anyone can paste in to get the same machine. Freestyle reuses the milestone 06 level builder (same Game, same level file format), so a device is just a level.

## Scope

- **Route:** `?freestyle` / `#freestyle`, plus a **Freestyle** button in the HUD level picker.
- **Board:** a blank Garage bench (floor and end walls) with an unlimited tray of every part kind, goals included, and editor-style plank resize (`[` / `]`, Shift for height).
- **My devices** panel:
  - device name
  - Save
  - list of saved devices with Load and Delete
  - New (blank bench)
  - Copy share code
  - Paste share code
  - a status line
- **Device store** (`src/game/device-store.ts`):
  - devices are stored as level JSON under one `localStorage` key, behind an injectable storage interface
  - every read and write is guarded, so a full, blocked or corrupt store never breaks the game
  - entries that no longer parse are skipped
- **Share codes** (`src/levels/share-code.ts`):
  - `CRM1.` followed by base64url of the deflate-compressed level JSON
  - decoding validates with `parseLevel`, so a bad or tampered code is refused with a readable message
  - a typical Garage machine is under 2 KB (gameplan open question)

## Out of scope

- Unlocking parts through progression (Freestyle offers every part for now; progression milestone later).
- Online sharing or galleries (post-v1, no servers).
- Player-facing tray limits or challenge authoring (that's the dev editor).
- Replay codes that include a run's medals (scoring milestone).
- Gamepad controls (milestone 03).

## Dependencies

- **Depends on:** milestone 06 (editor, level file format).
- **Blocks:** nothing directly. Gamepad (03) comes next.

## Acceptance criteria

- [x] A share code round-trips any level exactly (`garage-test`, `first-bell` plus a solution, and a level with every part type). It starts with `CRM1.`, and a typical device's code is under 2 KB — test: `tests/unit/share-code.test.ts::round trip`
- [x] Bad codes are refused with a readable error: wrong prefix, not base64, not deflate, and valid JSON that fails `parseLevel` — test: `tests/unit/share-code.test.ts::bad codes`
- [x] The device store saves, lists (newest first), loads, renames by saving under the same name, and deletes devices. It skips corrupt entries and survives a storage that throws on read or write — test: `tests/unit/device-store.test.ts`
- [x] In the browser:
  - open `?freestyle`, place parts including a bell, save the device as "My machine", reload, and load it back with the same parts
  - Copy share code, start New, paste the code: the same parts again
  - Run → Reset works, and the bell gives WORKS!

  — test: `tests/browser/freestyle.mjs`
- [x] Building and sharing devices in Freestyle is fun and easy — verified by user playtest 2026-11-30 ("feels good now")

## Exit condition

User opens Freestyle, builds a device, saves it, and closes and reopens the page: the device is still in My devices. They copy its share code, paste it into Freestyle in another browser or a private window, and get the same machine.

## Test plan

- **Red first:** `tests/unit/share-code.test.ts`, `tests/unit/device-store.test.ts`, `tests/browser/freestyle.mjs`.
- **Regression:** `npm test` (golden hash unchanged), `npm run test:browser` (all three browser tests), `npm run smoke`, `npm run test:determinism`.
- **Manual playtest:** the exit condition on the hosted page and in `npm run dev`.

## Notes

- **Device = level:** a saved device is a level (`id`, `name`, `parts`, `tray: []`), so everything authored in Freestyle can later be promoted to a real level through the dev editor (Load JSON).
- **Share code format:** `CRM1.` is the version prefix. Changing the level file format needs a new prefix and a decoder for the old one.

### Progress log (2026-11-30)

- Red (`test(m07)` commit) → green. 66/66 Node tests, all three browser tests, smoke, and the Chromium golden pass; the golden hash is unchanged.
- **Share codes** use the built-in `CompressionStream('deflate-raw')` in browsers and Node, so there's no new dependency. A typical device (the Garage bench, 12 dominoes, a chute and a bumper) encodes well under 2 KB. Whitespace and line breaks from chat apps are ignored when decoding.
- **Device store:** one `localStorage` key, `crm.devices.v1`. Device ids are slugs of the name ("Domino run!" → `domino-run`), so every saved device is a valid level that can be promoted to a real level in the dev editor (Copy share code → decode → Load JSON).
- **UI:**
  - Freestyle shares the editor's side-panel column.
  - Delete takes two clicks (Delete → "Sure?"), since the page sandbox can't show confirm dialogs.
  - The HUD picker gains a **Freestyle** button.
- **Browser test setup:** in the test's 1280×520 viewport the floor sits behind the tray bar, so the test hangs the bell at y = 400 (bells are fixed parts) and waits for the async share code.
