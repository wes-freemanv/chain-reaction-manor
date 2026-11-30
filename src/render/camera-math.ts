// Pure camera math (no three), unit-testable in Node. Units: metres on the board plane.
// Rendering-only: nothing here can affect the simulation.

export interface FollowBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface FollowOptions {
  /** Bodies slower than this (m/s) are ignored. */
  minSpeed: number;
  /** Margin around the framed bodies, m. */
  padding: number;
  /** Viewport width / height. */
  aspect: number;
  /** The camera centre is clamped into this box. */
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  minHalfHeight: number;
  maxHalfHeight: number;
}

export interface CameraTarget {
  x: number;
  y: number;
  /** Half the visible height at the board plane, m (the zoom). */
  halfHeight: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Bodies further than this outside the camera bounds have left the board (fell off): ignored. */
export const OFF_BOARD_MARGIN_M = 0.5;

function onBoard(b: FollowBody, o: FollowOptions): boolean {
  const m = OFF_BOARD_MARGIN_M;
  return (
    b.x >= o.bounds.minX - m &&
    b.x <= o.bounds.maxX + m &&
    b.y >= o.bounds.minY - m &&
    b.y <= o.bounds.maxY + m
  );
}

/** Frames an axis-aligned box (with padding) and clamps it to the options. */
export function frameBox(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  o: FollowOptions,
): CameraTarget {
  const halfHeight = Math.max(
    (maxY - minY) / 2 + o.padding,
    ((maxX - minX) / 2 + o.padding) / o.aspect,
  );
  return {
    x: clamp((minX + maxX) / 2, o.bounds.minX, o.bounds.maxX),
    y: clamp((minY + maxY) / 2, o.bounds.minY, o.bounds.maxY),
    halfHeight: clamp(halfHeight, o.minHalfHeight, o.maxHalfHeight),
  };
}

/**
 * Follow-the-action target (feel decision 9): centre = speed-weighted mean of moving bodies,
 * zoom = fit their bounding box. Bodies that left the board are ignored. Returns null when
 * nothing (on the board) moves, meaning "hold".
 */
export function followTarget(bodies: readonly FollowBody[], o: FollowOptions): CameraTarget | null {
  let wSum = 0;
  let cx = 0;
  let cy = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of bodies) {
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < o.minSpeed || !onBoard(b, o)) continue;
    wSum += speed;
    cx += b.x * speed;
    cy += b.y * speed;
    minX = Math.min(minX, b.x);
    maxX = Math.max(maxX, b.x);
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y);
  }
  if (wSum === 0) return null;
  const box = frameBox(minX, maxX, minY, maxY, o);
  return {
    x: clamp(cx / wSum, o.bounds.minX, o.bounds.maxX),
    y: clamp(cy / wSum, o.bounds.minY, o.bounds.maxY),
    halfHeight: box.halfHeight,
  };
}

/** Critically damped spring step toward `target` (frame-rate independent). */
export function springStep(
  value: number,
  velocity: number,
  target: number,
  omega: number,
  dt: number,
): [number, number] {
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = value - target;
  const temp = (velocity + omega * change) * dt;
  return [target + (change + temp) * exp, (velocity - omega * temp) * exp];
}
