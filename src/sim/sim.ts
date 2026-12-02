// The simulation: a Rapier world built from a part list, stepped at a fixed 120 Hz by the caller.
// Reset = rebuild from the part list (tech.md rule 5), never a physics-state restore.
import type { Rapier } from './physics.ts';
import type { PartSpec, PartType } from './parts.ts';
import { buildWorld, type BuiltWorld, type RoomBounds, type Space } from './build-world.ts';
import {
  createTriggers,
  touching,
  type BellStrike,
  type GoalHit,
  type Triggers,
} from './triggers.ts';
import { MATERIALS } from './materials.ts';
import { createSpectacle, type SpectacleScore } from './spectacle.ts';
import {
  GRAVITY_Y,
  SETTLE_SPEED_MPS,
  SETTLE_SPIN_RADPS,
  SETTLE_STEPS,
  SIM_DT,
} from './constants.ts';

const G = -GRAVITY_Y;

export type { BellStrike, GoalHit } from './triggers.ts';
export type { SpectacleScore } from './spectacle.ts';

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
  /** Linear velocity, m/s (for the camera director). */
  vx: number;
  vy: number;
  vz: number;
}

export interface SimOptions {
  /** Step counts at which to capture world.takeSnapshot() for hashing. */
  checkpoints?: readonly number[];
  /** '3d' for rooms (milestone 12): bodies move on every axis. Default: the 2.5D board. */
  space?: Space;
  /** Room walls (3D levels): four wall colliders on the room bounds. */
  room?: RoomBounds;
}

export interface Sim {
  readonly stepCount: number;
  readonly snapshots: ReadonlyMap<number, Uint8Array>;
  step(): void;
  /** Sets a body's planar velocity, m/s, and optionally its spin about +Z, rad/s (test
   * setups and launch-speed level starts). */
  setLinvel(id: number, vx: number, vy: number, wz?: number): void;
  /** Angular velocity about +Z, rad/s (tests). */
  angvelZ(id: number): number;
  rebuild(): void;
  readBodies(): BodyState[];
  /** Spectacle measures of this run so far (milestone 10). */
  spectacle(): SpectacleScore;
  /** Goal part IDs in this world (ascending). */
  readonly goalIds: readonly number[];
  /** Goal hits since the last call (each goal fires at most once per run). */
  takeGoalHits(): GoalHit[];
  /** Bell strikes since the last call: every strike rings, not just the goal-firing one. */
  takeBellStrikes(): BellStrike[];
  /** True when every dynamic body is asleep (vacuously true with none). */
  allDynamicSleeping(): boolean;
  dispose(): void;
}

export function createSim(R: Rapier, parts: readonly PartSpec[], opts: SimOptions = {}): Sim {
  const checkpoints = new Set(opts.checkpoints ?? []);
  const snapshots = new Map<number, Uint8Array>();
  const space = opts.space ?? '2.5d';
  let built: BuiltWorld = buildWorld(R, parts, space, opts.room);
  let triggers: Triggers = createTriggers(built);
  let spectacle = createSpectacle(built);
  let stepCount = 0;
  /** Consecutive steps every material body has been nearly still. */
  let stillSteps = 0;

  return {
    get stepCount() {
      return stepCount;
    },
    snapshots,
    step() {
      applyRollingResistance(built);
      applyAirDrag(built);
      built.world.step();
      if (space === '2.5d') pinToPlane(built);
      stepCount += 1;
      stillSteps = bodiesStill(built, space) ? stillSteps + 1 : 0;
      triggers.afterStep(stepCount);
      spectacle.afterStep();
      if (checkpoints.has(stepCount)) snapshots.set(stepCount, built.world.takeSnapshot());
    },
    setLinvel(id, vx, vy, wz) {
      const b = built.bodies.find((e) => e.spec.id === id);
      if (!b) throw new Error(`no body with id ${id}`);
      b.body.setLinvel({ x: vx, y: vy, z: 0 }, true);
      if (wz !== undefined) b.body.setAngvel({ x: 0, y: 0, z: wz }, true);
    },
    angvelZ(id) {
      const b = built.bodies.find((e) => e.spec.id === id);
      if (!b) throw new Error(`no body with id ${id}`);
      return b.body.angvel().z;
    },
    rebuild() {
      built.world.free();
      built = buildWorld(R, parts, space, opts.room);
      triggers = createTriggers(built);
      spectacle = createSpectacle(built);
      stepCount = 0;
      stillSteps = 0;
      snapshots.clear();
    },
    get goalIds() {
      return triggers.goalIds;
    },
    spectacle() {
      return spectacle.score();
    },
    takeGoalHits() {
      return triggers.take();
    },
    takeBellStrikes() {
      return triggers.takeStrikes();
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
          vz: v.z,
        };
      });
    },
    allDynamicSleeping() {
      // Legacy bodies sleep in Rapier; material bodies never sleep, so they count as settled
      // once they have all been nearly still for SETTLE_STEPS steps.
      const legacyAsleep = built.bodies.every(
        ({ spec, body }) => !body.isDynamic() || spec.mat !== undefined || body.isSleeping(),
      );
      const hasMaterial = built.bodies.some(({ spec, body }) => body.isDynamic() && spec.mat);
      if (space === '3d') return stillSteps >= SETTLE_STEPS; // rooms: every body never sleeps
      return legacyAsleep && (!hasMaterial || stillSteps >= SETTLE_STEPS);
    },
    dispose() {
      built.world.free();
    },
  };
}

/**
 * Rolling resistance (milestone 04; gravity-based since playtest 2026-12-01). Rapier has none.
 * A material ball touching something decelerates by c_rr * g along its motion, where c_rr is
 * the mean of the ball's and the surface's coefficients, maxed over every touching surface
 * (independent of contact order). Constant, not speed-proportional: sanded wood barely slows
 * a ball, gravity does the driving, and felt still stops it. Only + - * / and sqrt.
 */
function applyRollingResistance(built: BuiltWorld): void {
  const { world, rollingByCollider } = built;
  for (const b of built.bodies) {
    if (b.spec.type !== 'ball' || !b.spec.mat || !b.body.isDynamic() || b.body.isSleeping())
      continue;
    const own = MATERIALS[b.spec.mat].rolling;
    let k = 0;
    world.contactPairsWith(b.collider, (other) => {
      const rate = (own + (rollingByCollider.get(other.handle) ?? own)) / 2;
      if (rate > k && touching(built, b.collider, other)) k = rate;
    });
    if (k <= 0) continue;
    const v = b.body.linvel();
    const speed = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z); // v.z = 0 on the 2.5D board
    if (speed === 0) continue;
    const f = Math.max(0, 1 - (k * G * SIM_DT) / speed);
    const w = b.body.angvel();
    b.body.setLinvel({ x: v.x * f, y: v.y * f, z: v.z * f }, false);
    b.body.setAngvel({ x: w.x * f, y: w.y * f, z: w.z * f }, false);
  }
}

/**
 * Quadratic air drag (a = -c |v| v) for materials with airDrag > 0, e.g. ping-pong balls.
 * Linear damping overstates drag at low speed, which made a struck ping-pong ball crawl
 * (playtest 2026-11-30). Bodies in ID order; sqrt is exactly specified, so this stays
 * deterministic.
 */
function applyAirDrag(built: BuiltWorld): void {
  for (const b of built.bodies) {
    const c = b.spec.mat ? MATERIALS[b.spec.mat].airDrag : 0;
    if (c <= 0 || !b.body.isDynamic() || b.body.isSleeping()) continue;
    const v = b.body.linvel();
    const speed = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
    const f = Math.max(0, 1 - c * speed * SIM_DT);
    b.body.setLinvel({ x: v.x * f, y: v.y * f, z: v.z * f }, false);
  }
}

/**
 * Keeps material bodies on the board plane (z = 0, no z velocity). They lock only X/Y
 * rotation, because Rapier drops friction when Z translation is locked as well. Contacts
 * are all in-plane, so this only removes numerical drift. Bodies in ID order.
 */
function pinToPlane(built: BuiltWorld): void {
  for (const b of built.bodies) {
    if (!b.spec.mat || !b.body.isDynamic()) continue;
    const t = b.body.translation();
    if (t.z !== 0) b.body.setTranslation({ x: t.x, y: t.y, z: 0 }, false);
    const v = b.body.linvel();
    if (v.z !== 0) b.body.setLinvel({ x: v.x, y: v.y, z: 0 }, false);
  }
}

/** Every dynamic material body (in rooms: every dynamic body) is nearly still. */
function bodiesStill(built: BuiltWorld, space: Space): boolean {
  for (const b of built.bodies) {
    if ((!b.spec.mat && space !== '3d') || !b.body.isDynamic()) continue;
    const v = b.body.linvel();
    const w = b.body.angvel();
    const spin = space === '3d' ? Math.sqrt(w.x * w.x + w.y * w.y + w.z * w.z) : Math.abs(w.z);
    if (
      Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) >= SETTLE_SPEED_MPS ||
      spin >= SETTLE_SPIN_RADPS
    )
      return false;
  }
  return true;
}
