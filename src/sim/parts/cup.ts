// Cup goal (milestone 05): fires after a ball rests inside for 0.5 s. Editor-only kind.
import type { PartKindDef } from '../catalog.ts';

export const CUP_PART: PartKindDef = {
  label: 'Cup',
  materials: ['wood'],
  editorOnly: true,
  make: (id, x, y, rot, mat) => ({ id, type: 'cup', x, y, rot, mat }),
};
