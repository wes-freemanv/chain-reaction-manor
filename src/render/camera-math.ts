// Pure camera math (no three), so it is unit-testable in Node. Units: metres.
export interface FollowBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
export interface FollowOptions {
  minSpeed: number;
  padding: number;
  aspect: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  minHalfHeight: number;
  maxHalfHeight: number;
}
export interface CameraTarget {
  x: number;
  y: number;
  halfHeight: number;
}
export function followTarget(
  _bodies: readonly FollowBody[],
  _o: FollowOptions,
): CameraTarget | null {
  throw new Error('not implemented');
}
