// Builds a Rapier world from a part list. Deterministic: same parts -> same world, because
// parts are created in ID order, all inputs are integers converted with exact division, and
// rotations come from the precomputed angle table.
import type { Rapier } from './physics.ts';
import { angleEntry } from './angles.ts';
import { isDynamicType, sortParts, type PartSpec } from './parts.ts';
import { MATERIALS, type MaterialId } from './materials.ts';
import { chuteSurface, localShapes } from './shapes.ts';
import {
  BOX_HALF_DEPTH_MM,
  CHUTE_RESTITUTION,
  GRAVITY_Y,
  MM_PER_M,
  PI,
  PRIMITIVE_MATERIALS,
  SHELL_INERTIA_FACTOR,
  SIM_DT,
} from './constants.ts';

export type World = InstanceType<Rapier['World']>;
export type RigidBody = ReturnType<World['createRigidBody']>;

export type Collider = ReturnType<World['createCollider']>;

export interface BuiltBody {
  spec: PartSpec;
  body: RigidBody;
  /** The part's first collider (a ball's only one). */
  collider: Collider;
  /** All of the part's colliders, in shape order (compound parts have several). */
  colliders: Collider[];
}

export interface BuiltWorld {
  world: World;
  /** In ascending part-ID order. */
  bodies: BuiltBody[];
  /** Collider handle -> rolling-resistance rate (1/s) of its material (0 = none/legacy). */
  rollingByCollider: Map<number, number>;
  /** Collider handle -> owning part (for contact lookups). */
  partByCollider: Map<number, BuiltBody>;
}

const m = (mm: number) => mm / MM_PER_M;

/** Material used when a milestone 05+ part has no `mat` (bells are brass, close to steel). */
const DEFAULT_MATERIAL: Partial<Record<PartSpec['type'], MaterialId>> = {
  bumper: 'rubber',
  funnel: 'wood',
  chute: 'wood',
  bell: 'steel',
  cup: 'wood',
};

export function buildWorld(R: Rapier, parts: readonly PartSpec[]): BuiltWorld {
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  world.timestep = SIM_DT;

  const bodies: BuiltBody[] = [];
  const rollingByCollider = new Map<number, number>();
  const partByCollider = new Map<number, BuiltBody>();
  for (const spec of sortParts(parts)) {
    const dynamic = isDynamicType(spec.type);
    const { qz, qw } = angleEntry(spec.rot);
    const desc = (dynamic ? R.RigidBodyDesc.dynamic() : R.RigidBodyDesc.fixed())
      .setTranslation(m(spec.x), m(spec.y), 0)
      .setRotation({ x: 0, y: 0, z: qz, w: qw });
    const matId = spec.mat ?? DEFAULT_MATERIAL[spec.type];
    if (dynamic && !matId) {
      // Milestone 01 plane lock (golden fixture): move in X/Y only, rotate about Z only.
      // Rapier drops sliding friction when Z translation and X/Y rotation are all locked.
      desc.enabledTranslations(true, true, false).enabledRotations(false, false, true);
    } else if (dynamic) {
      // Material bodies lock only X/Y rotation; sim.ts pins z = 0 after every step. Locking
      // all three axes makes Rapier drop sliding friction, so blocks glided like ice and
      // balls slid instead of rolling (playtest 2026-11-30).
      desc.enabledRotations(false, false, true);
      // No sleeping: Rapier froze slowly rolling balls short of where they would roll
      // (playtest 2026-12-01). sim.ts decides when the run has settled instead.
      desc.setCanSleep(false);
    }
    const mat = matId ? MATERIALS[matId] : null;
    if (dynamic && mat) desc.setLinearDamping(mat.linearDamping);
    const body = world.createRigidBody(desc);

    const colliders: Collider[] = [];
    // Chutes collide through one smooth two-sided trimesh (curve and exit lip); their segment
    // boxes are for placement and rendering only (playtest 2026-12-01).
    const physical = spec.type === 'chute' ? [null] : localShapes(spec);
    for (const shape of physical) {
      const cd =
        shape === null
          ? chuteMesh(R)
          : shape.kind === 'circle'
            ? R.ColliderDesc.ball(m(shape.r))
            : R.ColliderDesc.cuboid(m(shape.hw), m(shape.hh), m(BOX_HALF_DEPTH_MM));
      // Offsets only for compound parts; single shapes at the origin keep the milestone 01
      // collider setup exactly (golden hash).
      if (shape && (shape.x !== 0 || shape.y !== 0)) cd.setTranslation(m(shape.x), m(shape.y), 0);
      if (shape?.kind === 'box' && shape.rot !== 0) {
        const r = angleEntry(shape.rot);
        cd.setRotation({ x: 0, y: 0, z: r.qz, w: r.qw });
      }
      if (mat) {
        // Milestone 04 materials: per-material sqrt coefficients, multiplied per contact pair.
        cd.setFriction(mat.friction)
          .setRestitution(spec.type === 'chute' ? CHUTE_RESTITUTION : mat.restitution)
          .setFrictionCombineRule(R.CoefficientCombineRule.Multiply)
          .setRestitutionCombineRule(R.CoefficientCombineRule.Multiply);
        if (dynamic && shape?.kind === 'circle' && mat.shellArealDensity > 0) {
          // Hollow ball (ping-pong): mass from the shell, inertia 2/3 m r^2.
          const r = m(shape.r);
          const mass = mat.shellArealDensity * 4 * PI * r * r;
          const inertia = SHELL_INERTIA_FACTOR * mass * r * r;
          cd.setMassProperties(
            mass,
            { x: 0, y: 0, z: 0 },
            { x: inertia, y: inertia, z: inertia },
            { x: 0, y: 0, z: 0, w: 1 },
          );
        } else if (dynamic) cd.setDensity(spec.density ?? mat.density);
      } else {
        // Milestone 01 primitive tuning: keeps the domino-run golden hash unchanged.
        const legacy = PRIMITIVE_MATERIALS[spec.type as keyof typeof PRIMITIVE_MATERIALS];
        cd.setFriction(legacy.friction).setRestitution(legacy.restitution);
        if (dynamic) cd.setDensity(legacy.density);
      }
      const collider = world.createCollider(cd, body);
      rollingByCollider.set(collider.handle, mat ? mat.rolling : 0);
      colliders.push(collider);
    }

    const built: BuiltBody = { spec, body, collider: colliders[0], colliders };
    for (const c of colliders) partByCollider.set(c.handle, built);
    bodies.push(built);
  }
  return { world, bodies, rollingByCollider, partByCollider };
}

/** The chute's running surface as a strip of triangles across the board depth, local metres. */
function chuteMesh(R: Rapier) {
  const pts = chuteSurface();
  const z = m(BOX_HALF_DEPTH_MM);
  const vertices: number[] = [];
  for (const p of pts) vertices.push(m(p.x), m(p.y), -z, m(p.x), m(p.y), z);
  const indices: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = 2 * i;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  return R.ColliderDesc.trimesh(
    new Float32Array(vertices),
    new Uint32Array(indices),
    R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED,
  );
}
