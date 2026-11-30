// Milestone 02 test level: a floor, end walls, and a ledge tilted 5° so a ball placed on it
// rolls off to the right. The player builds the rest from the tray. No goals yet.
import type { LevelDef } from './types.ts';

export const GARAGE_TEST: LevelDef = {
  id: 'garage-test',
  name: 'Garage test bench',
  parts: [
    { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50 }, // floor, top at y = 0
    { id: 2, type: 'static-box', x: -1500, y: 980, rot: 355, hw: 300, hh: 20 }, // ledge, -5°
    // End walls keep parts on the board (inner faces at x = ±2960).
    { id: 3, type: 'static-box', x: -2980, y: 1000, rot: 0, hw: 20, hh: 1000 },
    { id: 4, type: 'static-box', x: 2980, y: 1000, rot: 0, hw: 20, hh: 1000 },
  ],
  tray: [
    { kind: 'ball', count: 2 },
    { kind: 'plank', count: 3 },
    { kind: 'box', count: 4 },
  ],
};
