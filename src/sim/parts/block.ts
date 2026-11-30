// Block: a loose wooden cube to knock about.
import type { PartKindDef } from '../catalog.ts';

export const BLOCK: PartKindDef = {
  label: 'Block',
  materials: ['wood'],
  make: (id, x, y, rot, mat) => ({ id, type: 'box', x, y, rot, hw: 50, hh: 50, mat }),
};
