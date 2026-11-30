// Golf ball: r 21 mm, ~46 g, lively bounce, low rolling resistance. Material is fixed.
import type { PartKindDef } from '../catalog.ts';

export const GOLF_BALL: PartKindDef = {
  label: 'Golf ball',
  materials: ['golf'],
  make: (id, x, y, rot, mat) => ({ id, type: 'ball', x, y, rot, r: 21, mat }),
};
