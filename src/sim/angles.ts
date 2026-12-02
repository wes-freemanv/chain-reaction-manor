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

/**
 * A part's orientation (milestone 12): yaw about the vertical +Y axis, then its tilt `rot`
 * about the part's own Z axis (q = q_yaw * q_rot). Products of table values only, no trig.
 * Yaw 0 gives exactly the 2.5D rotation (0, 0, qz, qw).
 */
export function partRotation(
  yaw: number,
  rot: number,
): { x: number; y: number; z: number; w: number } {
  const t = angleEntry(rot);
  if (yaw === 0) return { x: 0, y: 0, z: t.qz, w: t.qw };
  const y = angleEntry(yaw);
  // (0, sy, 0, cy) * (0, 0, sz, cz): w = cy cz, x = sy sz, y = sy cz, z = cy sz.
  return { x: y.qz * t.qz, y: y.qz * t.qw, z: y.qw * t.qz, w: y.qw * t.qw };
}
