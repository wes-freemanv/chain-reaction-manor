// Plank: fixed in place so it can serve as a ramp. Its material decides how things slide,
// bounce and roll on it.
import type { PartKindDef } from '../catalog.ts';

export const PLANK: PartKindDef = {
  label: 'Plank',
  materials: ['wood', 'steel', 'rubber', 'ice', 'felt'],
  make: (id, x, y, rot, mat) => ({ id, type: 'static-box', x, y, rot, hw: 400, hh: 15, mat }),
};
