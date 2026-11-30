// The simulation: a Rapier world built from a part list, stepped at a fixed 120 Hz by the caller.
// Reset = rebuild from the part list (tech.md rule 5), never a physics-state restore.
import type { Rapier } from './physics.ts';
import type { PartSpec, PartType } from './parts.ts';
import { buildWorld, type BuiltWorld } from './build-world.ts';

export interface BodyState {
  id: number;
  type: PartType;
  dynamic: boolean;
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  /** Linear velocity on the board plane, m/s (for the follow camera). */
  vx: number;
  vy: number;
}

export interface SimOptions {
  /** Step counts at which to capture world.takeSnapshot() for hashing. */
  checkpoints?: readonly number[];
}

export interface Sim {
  readonly stepCount: number;
  readonly snapshots: ReadonlyMap<number, Uint8Array>;
  step(): void;
  rebuild(): void;
  readBodies(): BodyState[];
  /** True when every dynamic body is asleep (vacuously true with none). */
  allDynamicSleeping(): boolean;
  dispose(): void;
}

export function createSim(R: Rapier, parts: readonly PartSpec[], opts: SimOptions = {}): Sim {
  const checkpoints = new Set(opts.checkpoints ?? []);
  const snapshots = new Map<number, Uint8Array>();
  let built: BuiltWorld = buildWorld(R, parts);
  let stepCount = 0;

  return {
    get stepCount() {
      return stepCount;
    },
    snapshots,
    step() {
      built.world.step();
      stepCount += 1;
      if (checkpoints.has(stepCount)) snapshots.set(stepCount, built.world.takeSnapshot());
    },
    rebuild() {
      built.world.free();
      built = buildWorld(R, parts);
      stepCount = 0;
      snapshots.clear();
    },
    readBodies() {
      return built.bodies.map(({ spec, body }) => {
        const t = body.translation();
        const q = body.rotation();
        const v = body.linvel();
        return {
          id: spec.id,
          type: spec.type,
          dynamic: body.isDynamic(),
          x: t.x,
          y: t.y,
          z: t.z,
          qx: q.x,
          qy: q.y,
          qz: q.z,
          qw: q.w,
          vx: v.x,
          vy: v.y,
        };
      });
    },
    allDynamicSleeping() {
      return built.bodies.every(({ body }) => !body.isDynamic() || body.isSleeping());
    },
    dispose() {
      built.world.free();
    },
  };
}
