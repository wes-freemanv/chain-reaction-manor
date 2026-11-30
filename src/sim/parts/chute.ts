// Curved chute: a fixed quarter-circle trough (radius 600 mm). A ball dropped into its top
// end leaves the bottom end along the exit tangent. Rotate it to turn a run.
import type { PartKindDef } from '../catalog.ts';

export const CHUTE: PartKindDef = {
  label: 'Chute',
  materials: ['wood', 'steel', 'ice'],
  make: (id, x, y, rot, mat) => ({ id, type: 'chute', x, y, rot, mat }),
};
