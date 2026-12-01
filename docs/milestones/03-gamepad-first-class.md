# Milestone 03: Player can build, run and reset with a gamepad

## Status

done (2026-12-01)

## Objective

Make the gamepad a first-class device, as the gameplan requires ("snappy and precise; mouse/keyboard and gamepad both first-class; seamless hot-swap"). Everything milestone 02 lets the player do with mouse and keyboard becomes possible with a controller alone, through the same semantic actions. The cursor is magnetic, so a stick can place parts precisely, and on-screen prompts follow whichever device was used last. This comes before the part catalog and levels so that every later feature is built and tested against both devices from day one, instead of retrofitting controller support at the end.

## Scope

- **Gamepad polling:** `src/input/gamepad.ts` polls the Gamepad API once per frame (standard mapping), with radial deadzones and response curves. It handles connect and disconnect, including a disconnect mid-drag, which cancels the drag safely.
- **Mapping to the existing actions (Xbox layout; PlayStation mapped equivalently):**
  - **Left stick:** moves the cursor.
  - **Right stick:** pans the camera.
  - **Zoom:** D-pad up/down, or LT/RT held + right stick Y when no part is held.
  - **Tray:** D-pad left/right cycles it (every slot, including the 11-card editor and Freestyle tray). The picked part comes into hand at the gamepad cursor.
  - **A:** picks or places.
  - **Rotate:** LB/RB coarse (15°), and LT/RT fine (1°) while a part is held.
  - **Y (hold):** disables snap.
  - **B:** deletes the held or selected part.
  - **X:** swaps the held or selected part's material (cycles, like Tab). The radial menu is still for `/design-game`.
  - **Start:** run/pause. **Back/View:** reset.
- **Soft-snap cursor:** within a small radius, the stick cursor is pulled toward nearby parts and attach points. The pull falls off with distance and never overrides intentional stick movement.
- **Device hot-swap:** the input layer tracks the last-used device. Prompts in the tray and HUD switch glyph sets: mouse/keyboard vs gamepad, with Xbox or PlayStation labels from the pad's ID string. Text glyphs are fine for now, and icon art comes in the `/design-game` milestone.
- **`render_game_to_text()`** adds `activeDevice` and the cursor position.

## Out of scope

- The X *radial* material menu (X cycles materials for now).
- Editor plank resize on the pad (`[` / `]` stay keyboard-only in the dev editor).
- Y-while-running slow-mo and LT/RT scrubbing (need the scrubber milestone).
- R3 energy-ribbon toggle (needs the energy ribbon).
- Remappable bindings and Steam Input (backlog, desktop milestone).
- Rumble/haptics (backlog, polish).
- Icon art for button prompts (`/design-game` milestone).

## Dependencies

- **Depends on:** milestone 02 (action layer, Build ⇄ Run, tray, placement).
- **Blocks:** nothing. Reordered on 2026-11-30 at the user's request: milestones 04–07 came first. This milestone picks up material swap (X) and works in Freestyle too.

## Acceptance criteria

- [x] Stick values inside the deadzone produce zero cursor motion, and values outside it are rescaled to the full range — test: `tests/unit/gamepad.test.ts::radial deadzone`
- [x] The soft-snap pull moves the cursor toward an attach point within the snap radius, does nothing outside it, and never exceeds the stick's own displacement — test: `tests/unit/soft-snap.test.ts::magnet pull bounded`
- [x] LT/RT mean fine rotate while a part is held, and zoom modifier when no part is held — test: `tests/unit/gamepad.test.ts::trigger context`
- [x] The last-used device switches on the first meaningful input from the other device. Stick noise inside the deadzone does not switch it — test: `tests/unit/device-tracker.test.ts::hot-swap`
- [x] In the browser, a mocked `navigator.getGamepads()` (injected over CDP) builds the milestone 02 exit machine with the controller only, then runs and resets it, and the part list round-trips exactly — test: `tests/browser/gamepad-build.mjs`
- [x] X swaps the held part's material, and B deletes it — test: `tests/unit/gamepad.test.ts::button map`
- [x] A gamepad disconnect while dragging cancels the drag with no console error — test: `tests/browser/gamepad-build.mjs::disconnect mid-drag`
- [x] Prompts show gamepad glyphs after pad input, and mouse/keyboard glyphs after mouse movement — test: `tests/browser/gamepad-build.mjs::prompts follow device`
- [x] With a real controller, cursor movement and placement feel snappy and precise, and the magnetic snap helps without fighting the player — verified by user playtest 2026-12-01 (accepted with the user's \"feels good now, merge the PRs\"; real-controller feel was not reported separately)

## Exit condition

User connects a controller and builds the ball-and-ramp machine using only the controller, presses Start to run it and Back to reset it. Then the user moves the mouse and the prompts switch to mouse/keyboard, and pressing a pad button switches them back.

## Test plan

- **Red first:** write the unit tests (deadzone, soft-snap, trigger context, device tracker) before implementing. The browser test uses a CDP-injected fake `navigator.getGamepads()` so it runs headless with no hardware.
- **Regression:** run `npm test`, `npm run test:determinism`, and milestone 02's browser tests before marking done. The mouse and keyboard flow must be unchanged.
- **Manual playtest:** a real controller in the user's browser.
- **Note:** a USB or Bluetooth pad may not pass through to the ChromeOS Linux container. Test in ChromeOS Chrome at `http://localhost:5173`, which ChromeOS forwards from the container.

## Notes

- **Assumption to confirm in playtest:** the gameplan binds LT/RT to both zoom and fine rotate. This milestone resolves the conflict by context: fine rotate while a part is held, zoom modifier otherwise.
- The input layer must never read device state inside `sim/`. Actions are resolved in `input/` and applied to the build state in Build mode only.

### Progress log (2026-11-30)

- Red (`test(m03)` commit) → green. 72/72 Node tests, all four browser tests, smoke, and the Chromium golden pass; the golden hash is unchanged.
- **Code layout:**
  - `src/input/gamepad.ts`: the pure `mapPad` (radial deadzone 0.15, squared cursor response at up to 1.8 m/s, button edges) and `createGamepadInput` (polls `navigator.getGamepads()`, repeats fine rotation while a trigger is held, emits `cancel` on disconnect).
  - `src/input/soft-snap.ts`: radius 120 mm, pull capped at the stick's own step.
  - `src/input/attach-points.ts`: part centres and long-box ends.
  - `src/input/device-tracker.ts`.
- **Prompts:** HUD hints switch between keyboard, Xbox (Ⓐ Ⓑ Ⓧ Ⓨ, LB/RB, LT/RT) and PlayStation (✕ ○ □ △, L1/R1, L2/R2), chosen from the pad's id string. The tray hides its 1–9 glyphs while the pad is in use, and a reticle marks the pad cursor when nothing is in hand.
- **Browser test:** a fake `navigator.getGamepads()` is installed with `Page.addScriptToEvaluateOnNewDocument` before boot. The test steers the stick in real time (rAF), builds the milestone 02 machine with the pad only, then runs and resets it, switches prompts back with the mouse, and disconnects in the middle of a drag.
- **Not verified here:** a real controller. The container has no USB or Bluetooth, so the feel AC is the user's playtest. On the dev machine, test in ChromeOS Chrome; on the hosted page, any desktop browser with a pad works.
