// Milestone 04 playground: three identical ramp-and-shelf lanes in ice (top), wood (middle)
// and felt (bottom). Drop the same ball at the top of each ramp and compare how far it gets.
import type { PartSpec } from '../sim/parts.ts';
import type { MaterialId } from '../sim/materials.ts';
import type { LevelDef } from './types.ts';

/** One lane: a -15° ramp whose low end meets a flat shelf at height y0, and an end stop. */
function lane(firstId: number, y0: number, mat: MaterialId): PartSpec[] {
  return [
    // Ramp centre chosen so its lower end (half-length 400 mm at 15°) meets the shelf start.
    { id: firstId, type: 'static-box', x: -2186, y: y0 + 104, rot: 345, hw: 400, hh: 15, mat },
    { id: firstId + 1, type: 'static-box', x: 200, y: y0, rot: 0, hw: 2000, hh: 15, mat },
    {
      id: firstId + 2,
      type: 'static-box',
      x: 2220,
      y: y0 + 75,
      rot: 0,
      hw: 20,
      hh: 60,
      mat: 'wood',
    },
  ];
}

export const MATERIAL_LAB: LevelDef = {
  id: 'material-lab',
  name: 'Material lab: ice, wood, felt',
  parts: [
    { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50, mat: 'wood' },
    { id: 2, type: 'static-box', x: -2980, y: 1500, rot: 0, hw: 20, hh: 1500, mat: 'wood' },
    { id: 3, type: 'static-box', x: 2980, y: 1500, rot: 0, hw: 20, hh: 1500, mat: 'wood' },
    ...lane(10, 2100, 'ice'),
    ...lane(20, 1350, 'wood'),
    ...lane(30, 600, 'felt'),
  ],
  tray: [
    { kind: 'ball', count: 6 },
    { kind: 'golf-ball', count: 3 },
    { kind: 'ping-pong-ball', count: 3 },
    { kind: 'plank', count: 4 },
    { kind: 'domino', count: 8 },
    { kind: 'box', count: 3 },
  ],
};
