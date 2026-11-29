// Builds a Rapier world from a part list. Deterministic: same parts -> same world, because
// parts are created in ID order, all inputs are integers converted with exact division, and
// rotations come from the precomputed angle table.
import type { Rapier } from './physics.ts';
import { angleEntry } from './angles.ts';
import { sortParts, type PartSpec } from './parts.ts';
import {
  BOX_HALF_DEPTH_MM,
  GRAVITY_Y,
  MM_PER_M,
  PRIMITIVE_MATERIALS,
  SIM_DT,
} from './constants.ts';

export type World = InstanceType<Rapier['World']>;
export type RigidBody = ReturnType<World['createRigidBody']>;

export interface BuiltBody {
  spec: PartSpec;
  body: RigidBody;
}

export interface BuiltWorld {
  world: World;
  /** In ascending part-ID order. */
  bodies: BuiltBody[];
}

const m = (mm: number) => mm / MM_PER_M;

export function buildWorld(R: Rapier, parts: readonly PartSpec[]): BuiltWorld {
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  world.timestep = SIM_DT;

  const bodies: BuiltBody[] = [];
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
    const body = world.createRigidBody(desc);

    const mat = PRIMITIVE_MATERIALS[spec.type];
    const shape =
      spec.type === 'ball'
        ? R.ColliderDesc.ball(m(spec.r))
        : R.ColliderDesc.cuboid(m(spec.hw), m(spec.hh), m(BOX_HALF_DEPTH_MM));
    shape.setFriction(mat.friction).setRestitution(mat.restitution);
    if (dynamic) shape.setDensity(mat.density);
    world.createCollider(shape, body);

    bodies.push({ spec, body });
  }
  return { world, bodies };
}
