// Domino: a tall, thin wooden slab (20 x 200 mm). Stand them in a row and tip the first.
import type { PartKindDef } from '../catalog.ts';

export const DOMINO: PartKindDef = {
  label: 'Domino',
  materials: ['wood'],
  make: (id, x, y, rot, mat) => ({ id, type: 'box', x, y, rot, hw: 10, hh: 100, mat }),
};
