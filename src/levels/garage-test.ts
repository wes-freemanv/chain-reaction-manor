// Garage test bench: a floor, end walls, and a ledge tilted 5° so a ball placed on it rolls
// off to the right. The player builds the rest from the tray. No goals yet.
// Tray slots 0-2 (ball, plank, block) are stable: tests address them by index.
import type { LevelDef } from './types.ts';

export const GARAGE_TEST: LevelDef = {
  id: 'garage-test',
  name: 'Garage test bench',
  parts: [
    { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50, mat: 'wood' }, // floor, top at y = 0
    { id: 2, type: 'static-box', x: -1500, y: 980, rot: 355, hw: 300, hh: 20, mat: 'wood' }, // ledge, -5°
    // End walls keep parts on the board (inner faces at x = ±2960).
    { id: 3, type: 'static-box', x: -2980, y: 1000, rot: 0, hw: 20, hh: 1000, mat: 'wood' },
    { id: 4, type: 'static-box', x: 2980, y: 1000, rot: 0, hw: 20, hh: 1000, mat: 'wood' },
    // Goal: ring the bell (hw 60, hh 90) standing on the floor.
    { id: 10, type: 'bell', x: 2750, y: 90, rot: 0 },
  ],
  tray: [
    { kind: 'ball', count: 2 },
    { kind: 'plank', count: 3 },
    { kind: 'box', count: 4 },
    { kind: 'domino', count: 6 },
    { kind: 'golf-ball', count: 2 },
    { kind: 'ping-pong-ball', count: 2 },
    { kind: 'bumper', count: 2 },
    { kind: 'funnel', count: 1 },
    { kind: 'chute', count: 1 },
  ],
};
