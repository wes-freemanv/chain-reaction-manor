// Deterministic rotation lookups. Part rotations are integer degrees; no trig at runtime.
import { ANGLE_TABLE } from './angle-table.ts';

export interface AngleEntry {
  sin: number;
  cos: number;
  /** Z component of the rotation quaternion (x and y are always 0 on the board plane). */
  qz: number;
  qw: number;
}

/** Wraps an integer degree count into [0, 360). */
export function wrapDeg(deg: number): number {
  if (!Number.isInteger(deg)) throw new Error(`rotation must be an integer degree, got ${deg}`);
  return ((deg % 360) + 360) % 360;
}

export function angleEntry(deg: number): AngleEntry {
  const [sin, cos, qz, qw] = ANGLE_TABLE[wrapDeg(deg)];
  return { sin, cos, qz, qw };
}
