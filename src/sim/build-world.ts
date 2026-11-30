// Builds a Rapier world from a part list. Deterministic: same parts -> same world, because
// parts are created in ID order, all inputs are integers converted with exact division, and
// rotations come from the precomputed angle table.
import type { Rapier } from './physics.ts';
import { angleEntry } from './angles.ts';
import { sortParts, type PartSpec } from './parts.ts';
import { MATERIALS } from './materials.ts';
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
  collider: Collider;
}

export interface BuiltWorld {
  world: World;
  /** In ascending part-ID order. */
  bodies: BuiltBody[];
  /** Collider handle -> rolling-resistance rate (1/s) of its material (0 = none/legacy). */
  rollingByCollider: Map<number, number>;
}

const m = (mm: number) => mm / MM_PER_M;

export function buildWorld(R: Rapier, parts: readonly PartSpec[]): BuiltWorld {
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  world.timestep = SIM_DT;

  const bodies: BuiltBody[] = [];
  const rollingByCollider = new Map<number, number>();
  for (const spec of sortParts(parts)) {
    const dynamic = spec.type !== 'static-box';
    const { qz, qw } = angleEntry(spec.rot);
    const desc = (dynamic ? R.RigidBodyDesc.dynamic() : R.RigidBodyDesc.fixed())
      .setTranslation(m(spec.x), m(spec.y), 0)
      .setRotation({ x: 0, y: 0, z: qz, w: qw });
    if (dynamic) {
      // 2.5D plane lock: move in X/Y only, rotate about Z only.
      desc.enabledTranslations(true, true, false).enabledRotations(false, false, true);
    }
    const mat = spec.mat ? MATERIALS[spec.mat] : null;
    if (dynamic && mat) desc.setLinearDamping(mat.linearDamping);
    const body = world.createRigidBody(desc);

    const shape =
      spec.type === 'ball'
        ? R.ColliderDesc.ball(m(spec.r))
        : R.ColliderDesc.cuboid(m(spec.hw), m(spec.hh), m(BOX_HALF_DEPTH_MM));
    if (mat) {
      // Milestone 04 materials: per-material sqrt coefficients, multiplied per contact pair.
      shape
        .setFriction(mat.friction)
        .setRestitution(mat.restitution)
        .setFrictionCombineRule(R.CoefficientCombineRule.Multiply)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Multiply);
      if (dynamic && spec.type === 'ball' && mat.shellArealDensity > 0) {
        // Hollow ball (ping-pong): mass from the shell, inertia 2/3 m r^2.
        const r = m(spec.r);
        const mass = mat.shellArealDensity * 4 * PI * r * r;
        const inertia = SHELL_INERTIA_FACTOR * mass * r * r;
        shape.setMassProperties(
          mass,
          { x: 0, y: 0, z: 0 },
          { x: inertia, y: inertia, z: inertia },
          { x: 0, y: 0, z: 0, w: 1 },
        );
      } else if (dynamic) shape.setDensity(mat.density);
    } else {
      // Milestone 01 primitive tuning: keeps the domino-run golden hash unchanged.
      const legacy = PRIMITIVE_MATERIALS[spec.type];
      shape.setFriction(legacy.friction).setRestitution(legacy.restitution);
      if (dynamic) shape.setDensity(legacy.density);
    }
    const collider = world.createCollider(shape, body);
    rollingByCollider.set(collider.handle, mat ? mat.rolling : 0);

    bodies.push({ spec, body, collider });
  }
  return { world, bodies, rollingByCollider };
}
