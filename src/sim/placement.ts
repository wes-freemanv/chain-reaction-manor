// Deterministic placement math on integer-mm part specs: grid snapping, rotation steps and
// overlap tests (separating-axis). Uses only + - * / sqrt and the angle table — no trig — so
// the same build is judged identically on every machine.
import type { PartSpec } from './parts.ts';
import { angleEntry, wrapDeg } from './angles.ts';
import { worldShapes } from './shapes.ts';
import { BOARD_BOUNDS_MM, GRID_MM, PLACEMENT_OVERLAP_TOLERANCE_MM as TOL } from './constants.ts';

/** Rounds to the grid (snap) or to whole mm (free). Never returns -0. */
export function snapPosition(x: number, y: number, snap: boolean): { x: number; y: number } {
  const g = snap ? GRID_MM : 1;
  return { x: Math.round(x / g) * g + 0, y: Math.round(y / g) * g + 0 };
}

/** Adds an integer number of degrees and wraps into [0, 360). */
export function rotateBy(deg: number, delta: number): number {
  if (!Number.isInteger(delta)) throw new Error(`rotation step must be an integer, got ${delta}`);
  return wrapDeg(deg + delta);
}

interface Circle {
  kind: 'circle';
  x: number;
  y: number;
  r: number;
}
interface Box {
  kind: 'box';
  x: number;
  y: number;
  hw: number;
  hh: number;
  /** Local axes: u = (c, s), v = (-s, c). */
  c: number;
  s: number;
}

/** A part's shapes on the board (compound parts have several; milestone 05). */
function shapesOf(p: PartSpec): (Circle | Box)[] {
  return worldShapes(p).map((w) => {
    if (w.kind === 'circle') return w;
    const { sin, cos } = angleEntry(w.rot);
    return { kind: 'box', x: w.x, y: w.y, hw: w.hw, hh: w.hh, c: cos, s: sin };
  });
}

/** Projects a world-space offset into a box's local frame. */
function toLocal(b: Box, x: number, y: number): [number, number] {
  const dx = x - b.x;
  const dy = y - b.y;
  return [dx * b.c + dy * b.s, -dx * b.s + dy * b.c];
}

function circleCircle(a: Circle, b: Circle): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return a.r + b.r - Math.sqrt(dx * dx + dy * dy) > TOL;
}

function circleBox(c: Circle, b: Box): boolean {
  const [lx, ly] = toLocal(b, c.x, c.y);
  if (Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh) return true; // centre inside the box
  const qx = Math.max(-b.hw, Math.min(b.hw, lx));
  const qy = Math.max(-b.hh, Math.min(b.hh, ly));
  const dx = lx - qx;
  const dy = ly - qy;
  return c.r - Math.sqrt(dx * dx + dy * dy) > TOL;
}

function boxBox(a: Box, b: Box): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const axes: [number, number][] = [
    [a.c, a.s],
    [-a.s, a.c],
    [b.c, b.s],
    [-b.s, b.c],
  ];
  for (const [nx, ny] of axes) {
    const ra = a.hw * Math.abs(nx * a.c + ny * a.s) + a.hh * Math.abs(-nx * a.s + ny * a.c);
    const rb = b.hw * Math.abs(nx * b.c + ny * b.s) + b.hh * Math.abs(-nx * b.s + ny * b.c);
    if (ra + rb - Math.abs(dx * nx + dy * ny) <= TOL) return false; // separating axis found
  }
  return true;
}

function shapesOverlap(sa: Circle | Box, sb: Circle | Box): boolean {
  if (sa.kind === 'circle' && sb.kind === 'circle') return circleCircle(sa, sb);
  if (sa.kind === 'circle' && sb.kind === 'box') return circleBox(sa, sb);
  if (sa.kind === 'box' && sb.kind === 'circle') return circleBox(sb, sa);
  return boxBox(sa as Box, sb as Box);
}

/** True when the two parts penetrate by more than the contact tolerance (touching is fine). */
export function partsOverlap(a: PartSpec, b: PartSpec): boolean {
  const sb = shapesOf(b);
  return shapesOf(a).some((x) => sb.some((y) => shapesOverlap(x, y)));
}

/** Hit test: is the board point (mm) inside any of the part's shapes? */
export function pointInPart(p: PartSpec, x: number, y: number): boolean {
  return shapesOf(p).some((s) => {
    if (s.kind === 'circle') {
      const dx = x - s.x;
      const dy = y - s.y;
      return dx * dx + dy * dy <= s.r * s.r;
    }
    const [lx, ly] = toLocal(s, x, y);
    return Math.abs(lx) <= s.hw && Math.abs(ly) <= s.hh;
  });
}

/** The part's centre lies on the board. */
export function inBoardBounds(p: PartSpec): boolean {
  const b = BOARD_BOUNDS_MM;
  return p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY;
}
