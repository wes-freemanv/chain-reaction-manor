// Domino: a tall, thin wooden slab (20 x 200 mm). Stand them in a row and tip the first.
// Balsa-light (DOMINO_DENSITY) so a golf ball can tip one (playtest 2026-11-30).
import type { PartKindDef } from '../catalog.ts';
import { DOMINO_DENSITY } from '../constants.ts';

export const DOMINO: PartKindDef = {
  label: 'Domino',
  materials: ['wood'],
  make: (id, x, y, rot, mat) => ({
    id,
    type: 'box',
    x,
    y,
    rot,
    hw: 10,
    hh: 100,
    mat,
    density: DOMINO_DENSITY,
  }),
};
