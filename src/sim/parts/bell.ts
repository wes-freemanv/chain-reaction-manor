// Bell goal (milestone 05): rings once when struck. Editor-only kind (milestone 06): levels
// place goals; player trays never offer them.
import type { PartKindDef } from '../catalog.ts';

export const BELL: PartKindDef = {
  label: 'Bell',
  materials: ['steel'],
  editorOnly: true,
  make: (id, x, y, rot, mat) => ({ id, type: 'bell', x, y, rot, mat }),
};
