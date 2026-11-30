// Bumper: a fixed rubber pad (300 x 40 mm). Anything that newly hits its face gets a kick
// along the pad's normal (BUMPER_KICK_MPS). Rotate it to aim the kick.
import type { PartKindDef } from '../catalog.ts';

export const BUMPER: PartKindDef = {
  label: 'Bumper',
  materials: ['rubber'],
  make: (id, x, y, rot, mat) => ({ id, type: 'bumper', x, y, rot, mat }),
};
