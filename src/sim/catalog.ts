// Part kinds the player can place, and the spec each one produces. Milestone 02 primitives;
// the real Garage catalog (ramps, dominoes, funnels, …) replaces this in a later milestone.
import type { PartSpec } from './parts.ts';

export type PartKind = 'ball' | 'plank' | 'box';

export interface PartKindDef {
  label: string;
  make(id: number, x: number, y: number, rot: number): PartSpec;
}

export const PART_KINDS: Readonly<Record<PartKind, PartKindDef>> = {
  ball: { label: 'Ball', make: (id, x, y, rot) => ({ id, type: 'ball', x, y, rot, r: 60 }) },
  // Planks are fixed in place so they can serve as ramps.
  plank: {
    label: 'Plank',
    make: (id, x, y, rot) => ({ id, type: 'static-box', x, y, rot, hw: 400, hh: 15 }),
  },
  box: {
    label: 'Block',
    make: (id, x, y, rot) => ({ id, type: 'box', x, y, rot, hw: 50, hh: 50 }),
  },
};
