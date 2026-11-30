// Shared level fixtures for the level file format and editor tests (milestone 06).
import type { LevelDef } from '../../src/levels/types.ts';

/** A level holding every part type, with materials, a density override and tray allowlists. */
export const EVERY_TYPE: LevelDef = {
  id: 'every-type',
  name: 'Every part type',
  parts: [
    { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50, mat: 'wood' },
    { id: 2, type: 'ball', x: -1000, y: 500, rot: 0, r: 40, mat: 'steel' },
    { id: 3, type: 'box', x: -800, y: 100, rot: 0, hw: 10, hh: 100, mat: 'wood', density: 160 },
    { id: 4, type: 'bumper', x: -400, y: 200, rot: 30, mat: 'rubber' },
    { id: 5, type: 'funnel', x: 0, y: 900, rot: 0, mat: 'felt' },
    { id: 6, type: 'chute', x: 600, y: 1200, rot: 90, mat: 'ice' },
    { id: 7, type: 'bell', x: 2700, y: 90, rot: 0, mat: 'steel' },
    { id: 8, type: 'cup', x: 1800, y: 80, rot: 0, mat: 'wood' },
    { id: 9, type: 'ball', x: 300, y: 1500, rot: 0, r: 20, mat: 'celluloid' },
  ],
  tray: [
    { kind: 'ball', count: 3, materials: ['steel', 'rubber'] },
    { kind: 'plank', count: 2 },
    { kind: 'bumper', count: 1 },
  ],
};
