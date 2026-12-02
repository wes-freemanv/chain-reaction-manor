// Semantic input actions. Devices (mouse/keyboard now, gamepad in milestone 03) produce these;
// gameplay code only ever sees actions (tech.md rule 8).

export type Action =
  /** Cursor position on the board plane, in mm (float; snapping happens in the build state). */
  /** Rooms (milestone 12): (x, z) is the floor-plan point, y the surface height there. */
  | { type: 'cursorMove'; x: number; y: number; z?: number }
  /** Pick tray slot (0-based; key 1 = slot 0). */
  | { type: 'pick'; slot: number }
  /** Primary press: place the held part, or grab the part under the cursor. */
  | { type: 'place' }
  /** Primary release: drop a dragged part. */
  | { type: 'release' }
  /** Esc: drop what's in hand without placing, clear selection. */
  | { type: 'cancel' }
  | { type: 'rotateCoarse'; dir: 1 | -1 }
  | { type: 'rotateFine'; dir: 1 | -1 }
  /** Rooms: tilt the part (Z / C) and lift the part in hand (PageUp / PageDown). */
  | { type: 'tilt'; dir: 1 | -1 }
  | { type: 'lift'; dir: 1 | -1 }
  /** Rooms camera: orbit by dragged pixels (middle-drag), and the next/previous focus area. */
  | { type: 'orbit'; dx: number; dy: number }
  | { type: 'focus'; dir: 1 | -1 }
  /** Shift held = free placement (snap off). */
  | { type: 'toggleSnap'; held: boolean }
  /** Tab / Shift+Tab / right-click: cycle the held or selected part's material. */
  | { type: 'swapMaterial'; dir: 1 | -1 }
  /** Editor only: [ / ] change a fixed plank's width (axis w) or, with Shift, height (h). */
  | { type: 'resize'; axis: 'w' | 'h'; dir: 1 | -1 }
  | { type: 'delete' }
  | { type: 'runPause' }
  /** Run timeline (milestone 11): step by sim steps, jump to a step, toggle slow motion. */
  | { type: 'scrub'; steps: number }
  | { type: 'scrubTo'; step: number }
  | { type: 'slowmo' }
  | { type: 'reset' }
  /** Camera only (handled by render, not the game). Units: board mm. */
  | { type: 'pan'; dx: number; dy: number }
  | { type: 'zoom'; delta: number };

export type ActionType = Action['type'];
