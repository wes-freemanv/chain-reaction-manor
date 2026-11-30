// Funnel: a fixed V (440 mm mouth, 120 mm neck, 300 mm tall) that gathers stray balls.
import type { PartKindDef } from '../catalog.ts';

export const FUNNEL_PART: PartKindDef = {
  label: 'Funnel',
  materials: ['wood', 'steel', 'felt'],
  make: (id, x, y, rot, mat) => ({ id, type: 'funnel', x, y, rot, mat }),
};
