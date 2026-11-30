// Ball: the workhorse. Swappable between wood, steel and rubber.
import type { PartKindDef } from '../catalog.ts';

export const BALL: PartKindDef = {
  label: 'Ball',
  materials: ['wood', 'steel', 'rubber'],
  make: (id, x, y, rot, mat) => ({ id, type: 'ball', x, y, rot, r: 40, mat }),
};
