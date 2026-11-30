// Ping-pong ball: r 20 mm, 2.7 g hollow celluloid shell with air drag. It floats, drifts
// and gets shoved around by anything heavier. Material is fixed.
import type { PartKindDef } from '../catalog.ts';

export const PING_PONG_BALL: PartKindDef = {
  label: 'Ping-pong',
  materials: ['celluloid'],
  make: (id, x, y, rot, mat) => ({ id, type: 'ball', x, y, rot, r: 20, mat }),
};
