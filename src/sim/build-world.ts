// Builds a Rapier world from a part list. Deterministic: same parts -> same world, because
// parts are created in ID order, all inputs are integers converted with exact division, and
// rotations come from the precomputed angle table.
import type { Rapier } from './physics.ts';
import { angleEntry } from './angles.ts';
import { isDynamicType, sortParts, type PartSpec } from './parts.ts';
import { MATERIALS, type MaterialId } from './materials.ts';
import { localShapes } from './shapes.ts';
import {
  BOX_HALF_DEPTH_MM,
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
    if (dynamic) {
      // 2.5D plane lock: move in X/Y only, rotate about Z only.
      desc.enabledTranslations(true, true, false).enabledRotations(false, false, true);
    }
    const matId = spec.mat ?? DEFAULT_MATERIAL[spec.type];
    const mat = matId ? MATERIALS[matId] : null;
    if (dynamic && mat) desc.setLinearDamping(mat.linearDamping);
    const body = world.createRigidBody(desc);

    const colliders: Collider[] = [];
    for (const shape of localShapes(spec)) {
      const cd =
        shape.kind === 'circle'
          ? R.ColliderDesc.ball(m(shape.r))
          : R.ColliderDesc.cuboid(m(shape.hw), m(shape.hh), m(BOX_HALF_DEPTH_MM));
      // Offsets only for compound parts; single shapes at the origin keep the milestone 01
      // collider setup exactly (golden hash).
      if (shape.x !== 0 || shape.y !== 0) cd.setTranslation(m(shape.x), m(shape.y), 0);
      if (shape.kind === 'box' && shape.rot !== 0) {
        const r = angleEntry(shape.rot);
        cd.setRotation({ x: 0, y: 0, z: r.qz, w: r.qw });
      }
      if (mat) {
        // Milestone 04 materials: per-material sqrt coefficients, multiplied per contact pair.
        cd.setFriction(mat.friction)
          .setRestitution(mat.restitution)
          .setFrictionCombineRule(R.CoefficientCombineRule.Multiply)
          .setRestitutionCombineRule(R.CoefficientCombineRule.Multiply);
        if (dynamic && shape.kind === 'circle' && mat.shellArealDensity > 0) {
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
        } else if (dynamic) cd.setDensity(mat.density);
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
