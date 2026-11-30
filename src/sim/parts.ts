// Part specs: the serializable build state. All lengths are integer millimetres and rotations
// are integer degrees, so a part list round-trips exactly (replay codes) and converts to
// metres deterministically.

import { isMaterialId, type MaterialId } from './materials.ts';

export type PartType = PartSpec['type'];

/** Fixed-geometry static parts (milestone 05): their shapes live in shapes.ts. */
export type FixedShapeType = 'bumper' | 'funnel' | 'chute' | 'bell' | 'cup';
/** Goal parts: they fire goalHit and count toward Works. */
export type GoalType = 'bell' | 'cup';

interface PartBase {
  /** Stable, unique ID. Bodies are created in ascending ID order. */
  id: number;
  /** Centre position on the board plane, mm. */
  x: number;
  y: number;
  /** Rotation about +Z, integer degrees. */
  rot: number;
  /** Material (milestone 04). Absent = milestone 01 primitive tuning (golden fixture). */
  mat?: MaterialId;
  /** Density override, integer kg/m³ (dynamic parts with a material). Absent = the
   * material's own density. Dominoes use it to be balsa-light (playtest 2026-11-30). */
  density?: number;
}

export interface BallSpec extends PartBase {
  type: 'ball';
  /** Radius, mm. */
  r: number;
}

export interface BoxSpec extends PartBase {
  type: 'box' | 'static-box';
  /** Half-width and half-height, mm. */
  hw: number;
  hh: number;
}

export interface FixedShapeSpec extends PartBase {
  type: FixedShapeType;
}

export type PartSpec = BallSpec | BoxSpec | FixedShapeSpec;

export const isGoalType = (t: PartType): t is GoalType => t === 'bell' || t === 'cup';
/** Only balls and loose boxes move; everything else is fixed to the board. */
export const isDynamicType = (t: PartType) => t === 'ball' || t === 'box';

/** Returns a copy sorted by ID; throws on duplicate or non-integer fields. */
export function sortParts(parts: readonly PartSpec[]): PartSpec[] {
  const sorted = [...parts].sort((a, b) => a.id - b.id);
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (i > 0 && sorted[i - 1].id === p.id) throw new Error(`duplicate part id ${p.id}`);
    const ints =
      p.type === 'ball'
        ? [p.id, p.x, p.y, p.rot, p.r]
        : p.type === 'box' || p.type === 'static-box'
          ? [p.id, p.x, p.y, p.rot, p.hw, p.hh]
          : [p.id, p.x, p.y, p.rot];
    if (p.density !== undefined) ints.push(p.density);
    if (!ints.every(Number.isInteger)) throw new Error(`part ${p.id} has non-integer fields`);
    if (p.mat !== undefined && !isMaterialId(p.mat))
      throw new Error(`part ${p.id} has unknown material ${String(p.mat)}`);
    if (p.density !== undefined && p.density <= 0)
      throw new Error(`part ${p.id} has non-positive density ${p.density}`);
  }
  return sorted;
}
