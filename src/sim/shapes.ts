// Part shapes in the part's local frame (milestone 05). One source of truth for colliders
// (build-world), placement overlap and hit tests (placement), and meshes (render).
// Lengths are mm, angles integer degrees; positions on curves come from the angle table, so
// everything is deterministic. Ball and box parts are a single shape at the origin.
import type { PartSpec } from './parts.ts';
import { angleEntry, wrapDeg } from './angles.ts';
import {
  BUMPER_HALF_MM,
  CHUTE_RADIUS_MM,
  CHUTE_SEGMENT_DEG,
  CHUTE_SEGMENT_HALF_MM,
  CHUTE_LIP_HALF_MM,
  CHUTE_SURFACE_STEP_DEG,
  CHUTE_WALL_HALF_MM,
  CUP,
  FUNNEL,
  BELL_HALF_MM,
} from './constants.ts';

export type LocalShape =
  | { kind: 'circle'; x: number; y: number; r: number }
  /** Box centred at (x, y), rotated `rot` degrees within the part's frame. `hd` is its
   * half-depth (absent = BOX_HALF_DEPTH_MM). */
  | { kind: 'box'; x: number; y: number; hw: number; hh: number; rot: number; hd?: number };

const box = (x: number, y: number, hw: number, hh: number, rot = 0): LocalShape => ({
  kind: 'box',
  x,
  y,
  hw,
  hh,
  rot: wrapDeg(rot),
});

function funnelShapes(): LocalShape[] {
  // Two walls from the neck (±neckHalf, -halfHeight) up to the mouth (±mouthHalf, +halfHeight).
  const { neckHalf, mouthHalf, wallHalf, wallDeg, wallHalfLength } = FUNNEL;
  const cx = (neckHalf + mouthHalf) / 2;
  return [
    box(-cx, 0, wallHalfLength, wallHalf, 180 - wallDeg),
    box(cx, 0, wallHalfLength, wallHalf, wallDeg),
  ];
}

function chuteShapes(): LocalShape[] {
  // Quarter circle from angle 180° (top left) to 270° (bottom), bounding box centred on the
  // origin, so the arc centre sits at (+R/2, +R/2). Segments sit just outside radius R so
  // their inner faces form the running surface.
  const R = CHUTE_RADIUS_MM;
  const c = R / 2;
  const mid = R + CHUTE_WALL_HALF_MM;
  const shapes: LocalShape[] = [];
  for (let a = 180 + CHUTE_SEGMENT_DEG / 2; a < 270; a += CHUTE_SEGMENT_DEG) {
    const { sin, cos } = angleEntry(a);
    shapes.push(
      box(c + mid * cos, c + mid * sin, CHUTE_SEGMENT_HALF_MM, CHUTE_WALL_HALF_MM, a + 90),
    );
  }
  // Exit lip: a short flat run past the bottom of the arc (inner face at y = c - R).
  shapes.push(box(c + CHUTE_LIP_HALF_MM, c - mid, CHUTE_LIP_HALF_MM, CHUTE_WALL_HALF_MM));
  return shapes;
}

function cupShapes(): LocalShape[] {
  const { innerHalf, wall, halfHeight } = CUP;
  return [
    box(0, -halfHeight + wall / 2, innerHalf + wall, wall / 2), // bottom
    box(-(innerHalf + wall / 2), 0, wall / 2, halfHeight), // left wall
    box(innerHalf + wall / 2, 0, wall / 2, halfHeight), // right wall
  ];
}

export function localShapes(p: PartSpec): LocalShape[] {
  switch (p.type) {
    case 'ball':
      return [{ kind: 'circle', x: 0, y: 0, r: p.r }];
    case 'box':
    case 'static-box': {
      const shape = box(0, 0, p.hw, p.hh);
      return [p.hd === undefined ? shape : ({ ...shape, hd: p.hd } as LocalShape)];
    }
    case 'bumper':
      return [box(0, 0, BUMPER_HALF_MM.hw, BUMPER_HALF_MM.hh)];
    case 'bell':
      return [box(0, 0, BELL_HALF_MM.hw, BELL_HALF_MM.hh)];
    case 'funnel':
      return funnelShapes();
    case 'chute':
      return chuteShapes();
    case 'cup':
      return cupShapes();
  }
}

/** A shape placed on the board: local shape transformed by the part's position and rotation. */
export type WorldShape =
  | { kind: 'circle'; x: number; y: number; r: number }
  | { kind: 'box'; x: number; y: number; hw: number; hh: number; rot: number };

export function worldShapes(p: PartSpec): WorldShape[] {
  const { sin, cos } = angleEntry(p.rot);
  return localShapes(p).map((s) => {
    const x = p.x + s.x * cos - s.y * sin;
    const y = p.y + s.x * sin + s.y * cos;
    return s.kind === 'circle'
      ? { kind: 'circle', x, y, r: s.r }
      : { kind: 'box', x, y, hw: s.hw, hh: s.hh, rot: wrapDeg(p.rot + s.rot) };
  });
}

/**
 * The chute's running surface for physics (playtest 2026-12-01): points along the inner
 * radius every CHUTE_SURFACE_STEP_DEG (local mm, from the angle table), then the flat exit lip,
 * built into one smooth trimesh. The box segments above still serve placement and rendering; as separate colliders
 * their joints ("internal edges") robbed a rolling ball of half its speed.
 */
export function chuteSurface(): { x: number; y: number }[] {
  const R = CHUTE_RADIUS_MM;
  const c = R / 2;
  const out: { x: number; y: number }[] = [];
  for (let a = 180; a <= 270; a += CHUTE_SURFACE_STEP_DEG) {
    const { sin, cos } = angleEntry(a);
    out.push({ x: c + R * cos, y: c + R * sin });
  }
  // The flat exit lip continues the same surface, so there is no joint for a ball to catch on.
  out.push({ x: c + 2 * CHUTE_LIP_HALF_MM, y: c - R });
  return out;
}
