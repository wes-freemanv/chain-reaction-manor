// 3D placement queries for rooms (milestone 12). A static Rapier world holding every part of
// the build (all fixed, never stepped for gameplay) answers three questions exactly, for any
// shape the sim uses, including tilted and compound parts:
//   drop    — lowered straight down at its (x, z), how far does a part fall before it lands?
//   overlap — does a part intersect anything (the walls included)?
//   pick    — which player part is under a point, seen from above?
// Answers are rounded to whole mm by the caller, so builds stay integer and deterministic.
import type { Rapier } from '../sim/physics.ts';
import type { PartSpec } from '../sim/parts.ts';
import { buildWorld, type BuiltWorld, type RoomBounds } from '../sim/build-world.ts';
import { localShapes } from '../sim/shapes.ts';
import { partRotation, angleEntry } from '../sim/angles.ts';
import { BOX_HALF_DEPTH_MM, MM_PER_M, PLACEMENT_OVERLAP_TOLERANCE_MM } from '../sim/constants.ts';

type Quat = { x: number; y: number; z: number; w: number };
type Vec = { x: number; y: number; z: number };

const m = (mm: number) => mm / MM_PER_M;

function mul(a: Quat, b: Quat): Quat {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}

/** Rotates v by unit quaternion q. */
function rotate(q: Quat, v: Vec): Vec {
  const p = mul(mul(q, { x: v.x, y: v.y, z: v.z, w: 0 }), { x: -q.x, y: -q.y, z: -q.z, w: q.w });
  return { x: p.x, y: p.y, z: p.z };
}

interface PlacedShape {
  shape: InstanceType<Rapier['Ball']> | InstanceType<Rapier['Cuboid']>;
  pos: Vec;
  rot: Quat;
}

export interface SpaceQuery {
  /** How far (mm) the part falls from where it is before landing; null if nothing is below. */
  dropDistance(spec: PartSpec, ignoreId: number | null): number | null;
  /** True when the part penetrates something by more than the contact tolerance. */
  overlaps(spec: PartSpec, ignoreId: number | null): boolean;
  /** The player part (id ≥ minId) nearest the top along a vertical line at (x, z), or null. */
  pick(x: number, z: number, minId: number): number | null;
}

/**
 * Creates the query for a room. `parts()` is read on every question; the query world is
 * rebuilt only when the part list changes.
 */
export function createSpaceQuery(
  R: Rapier,
  room: RoomBounds,
  parts: () => readonly PartSpec[],
): SpaceQuery {
  let key = '';
  let built: BuiltWorld | null = null;
  const owner = new Map<number, number>(); // collider handle -> part id

  const world = () => {
    const list = parts();
    const k = JSON.stringify(list);
    if (built && k === key) return built.world;
    built?.world.free();
    built = buildWorld(R, list, '3d', room, { allFixed: true });
    built.world.gravity = { x: 0, y: 0, z: 0 };
    built.world.step(); // fills the query structures; every body is fixed, nothing moves
    owner.clear();
    for (const b of built.bodies) for (const c of b.colliders) owner.set(c.handle, b.spec.id);
    key = k;
    return built.world;
  };

  /** The part's shapes at its pose, shrunk by `shrink` mm on every side. */
  function shapesOf(spec: PartSpec, shrink: number): PlacedShape[] {
    const q = partRotation(spec.yaw ?? 0, spec.rot);
    const origin = { x: m(spec.x), y: m(spec.y), z: m(spec.z ?? 0) };
    return localShapes(spec).map((s) => {
      const off = rotate(q, { x: m(s.x), y: m(s.y), z: 0 });
      const pos = { x: origin.x + off.x, y: origin.y + off.y, z: origin.z + off.z };
      if (s.kind === 'circle')
        return { shape: new R.Ball(m(Math.max(0.5, s.r - shrink))), pos, rot: q };
      const t = angleEntry(s.rot);
      const half = (v: number) => m(Math.max(0.5, v - shrink));
      return {
        shape: new R.Cuboid(half(s.hw), half(s.hh), half(s.hd ?? BOX_HALF_DEPTH_MM)),
        pos,
        rot: s.rot === 0 ? q : mul(q, { x: 0, y: 0, z: t.qz, w: t.qw }),
      };
    });
  }

  const notIgnored = (ignoreId: number | null) => (c: { handle: number }) =>
    ignoreId === null || owner.get(c.handle) !== ignoreId;

  return {
    dropDistance(spec, ignoreId) {
      const w = world();
      const keep = notIgnored(ignoreId);
      let best: number | null = null;
      for (const s of shapesOf(spec, 0)) {
        const hit = w.castShape(
          s.pos,
          s.rot,
          { x: 0, y: -1, z: 0 },
          s.shape,
          0,
          100,
          true,
          undefined,
          undefined,
          undefined,
          undefined,
          keep,
        );
        if (hit && (best === null || hit.time_of_impact < best)) best = hit.time_of_impact;
      }
      return best === null ? null : best * MM_PER_M;
    },
    overlaps(spec, ignoreId) {
      const w = world();
      const keep = notIgnored(ignoreId);
      let found = false;
      for (const s of shapesOf(spec, PLACEMENT_OVERLAP_TOLERANCE_MM)) {
        w.intersectionsWithShape(
          s.pos,
          s.rot,
          s.shape,
          () => {
            found = true;
            return false; // stop at the first
          },
          undefined,
          undefined,
          undefined,
          undefined,
          keep,
        );
        if (found) return true;
      }
      return false;
    },
    pick(x, z, minId) {
      const w = world();
      const ray = new R.Ray({ x: m(x), y: m(room.maxY + 1000), z: m(z) }, { x: 0, y: -1, z: 0 });
      let best: { toi: number; id: number } | null = null;
      w.intersectionsWithRay(ray, 100, true, (hit) => {
        const id = owner.get(hit.collider.handle);
        if (id !== undefined && id >= minId && (!best || hit.timeOfImpact < best.toi))
          best = { toi: hit.timeOfImpact, id };
        return true;
      });
      return (best as { id: number } | null)?.id ?? null;
    },
  };
}
