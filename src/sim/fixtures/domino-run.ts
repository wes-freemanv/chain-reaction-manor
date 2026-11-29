// Milestone 01 test machine: a ball drops onto a ramp, rolls onto the floor and topples a row
// of five dominoes against a back wall. Its golden hash lives in tests/golden/domino-run.json.
// Changing anything here changes the golden hash, so do it deliberately.
import type { PartSpec } from '../parts.ts';

export const DOMINO_RUN: readonly PartSpec[] = [
  { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50 }, // floor, top at y = 0
  { id: 2, type: 'static-box', x: 2000, y: 300, rot: 0, hw: 20, hh: 300 }, // back wall
  { id: 3, type: 'static-box', x: -1200, y: 500, rot: 340, hw: 700, hh: 20 }, // ramp, -20°
  { id: 10, type: 'ball', x: -1750, y: 1000, rot: 0, r: 60 },
  { id: 20, type: 'box', x: 300, y: 100, rot: 0, hw: 10, hh: 100 },
  { id: 21, type: 'box', x: 420, y: 100, rot: 0, hw: 10, hh: 100 },
  { id: 22, type: 'box', x: 540, y: 100, rot: 0, hw: 10, hh: 100 },
  { id: 23, type: 'box', x: 660, y: 100, rot: 0, hw: 10, hh: 100 },
  { id: 24, type: 'box', x: 780, y: 100, rot: 0, hw: 10, hh: 100 },
];
