// Contact-driven part behaviour (milestone 05): bumper kicks and goal detection.
// Runs around each fixed step, iterating parts in ID order and touching bodies sorted by ID,
// using only + - * / and sqrt, so it stays deterministic.
import type { BuiltBody, BuiltWorld, Collider } from './build-world.ts';
import { isGoalType, type GoalType } from './parts.ts';
import { angleEntry } from './angles.ts';
import { pairRestitution } from './materials.ts';
import {
  BELL_RESTRIKE_STEPS,
  BELL_STRIKE_SPEED_MPS,
  BUMPER_KICK_MPS,
  CUP,
  CUP_REST_SPEED_MPS,
  CUP_REST_STEPS,
  MM_PER_M,
  TOUCH_GAP_M,
} from './constants.ts';

export interface GoalHit {
  id: number;
  kind: GoalType;
  step: number;
  /** Bell: the striking body's arrival speed, m/s (the ding's volume follows it). Cup: 0. */
  speed: number;
}

/** A bell strike (every one rings; the first also fires the goal). */
export interface BellStrike {
  id: number;
  step: number;
  /** Strike speed, m/s: the striking body's arrival speed for a direct hit. */
  speed: number;
}

export interface Triggers {
  /** Goal part IDs in ascending order. */
  readonly goalIds: readonly number[];
  afterStep(step: number): void;
  /** Goal hits since the last call, in firing order. */
  take(): GoalHit[];
  /** Bell strikes since the last call, in order. */
  takeStrikes(): BellStrike[];
}

/**
 * True when the two colliders have a contact point within TOUCH_GAP_M, or one the solver
 * pushed on this step. Manifold distances are measured before the step resolves an impact, so
 * the first step of a hit can still report a small gap; its impulse is what shows the hit.
 */
export function touching(built: BuiltWorld, a: Collider, b: Collider): boolean {
  let hit = false;
  built.world.contactPair(a, b, (manifold) => {
    for (let i = 0; i < manifold.numContacts(); i++) {
      if (manifold.contactDist(i) <= TOUCH_GAP_M || manifold.contactImpulse(i) > 0) hit = true;
    }
  });
  return hit;
}

/** Dynamic parts touching any collider of `part`, sorted by ID. */
export function touchingDynamics(built: BuiltWorld, part: BuiltBody): BuiltBody[] {
  const found = new Map<number, BuiltBody>();
  for (const c of part.colliders) {
    built.world.contactPairsWith(c, (other) => {
      const owner = built.partByCollider.get(other.handle);
      if (!owner || !owner.body.isDynamic() || found.has(owner.spec.id)) return;
      if (touching(built, c, other)) found.set(owner.spec.id, owner);
    });
  }
  return [...found.values()].sort((a, b) => a.spec.id - b.spec.id);
}

export function createTriggers(built: BuiltWorld): Triggers {
  const bumpers = built.bodies.filter((b) => b.spec.type === 'bumper');
  const bells = built.bodies.filter((b) => b.spec.type === 'bell');
  const cups = built.bodies.filter((b) => b.spec.type === 'cup');
  const dynamics = built.bodies.filter((b) => b.body.isDynamic());
  const goalIds = built.bodies.filter((b) => isGoalType(b.spec.type)).map((b) => b.spec.id);

  /** Contacts that existed after the previous step: key = fixedId * 1e6 + dynamicId. */
  let wasTouching = new Set<number>();
  const fired = new Set<number>();
  const cupRest = new Map<number, number>();
  let pending: GoalHit[] = [];
  let strikes: BellStrike[] = [];
  const lastStrike = new Map<number, number>();
  const bellMat = (b: BuiltBody) => b.spec.mat ?? 'steel'; // bells default to brass ≈ steel

  const fire = (part: BuiltBody, step: number, speed: number) => {
    if (fired.has(part.spec.id)) return;
    fired.add(part.spec.id);
    pending.push({ id: part.spec.id, kind: part.spec.type as GoalType, step, speed });
  };

  return {
    goalIds,
    afterStep(step) {
      const nowTouching = new Set<number>();
      // Bells: every strike rings (playtest 2026-12-01), measured from the jolt the bell
      // receives this step, so a ball knocked into it by another counts and resting contact
      // never does. The first strike also fires the goal.
      for (const bell of bells) {
        let strongest = 0;
        for (const d of touchingDynamics(built, bell)) {
          let impulse = 0;
          for (const c of bell.colliders)
            built.world.contactPair(c, d.collider, (manifold) => {
              for (let i = 0; i < manifold.numContacts(); i++)
                impulse += manifold.contactImpulse(i);
            });
          const e = d.spec.mat && bellMat(bell) ? pairRestitution(d.spec.mat, bellMat(bell)!) : 0;
          strongest = Math.max(strongest, impulse / (d.body.mass() * (1 + e)));
        }
        const last = lastStrike.get(bell.spec.id) ?? -Infinity;
        if (strongest >= BELL_STRIKE_SPEED_MPS && step - last >= BELL_RESTRIKE_STEPS) {
          lastStrike.set(bell.spec.id, step);
          strikes.push({ id: bell.spec.id, step, speed: strongest });
          fire(bell, step, strongest);
        }
      }
      for (const part of bumpers) {
        for (const d of touchingDynamics(built, part)) {
          const key = part.spec.id * 1e6 + d.spec.id;
          nowTouching.add(key);
          if (wasTouching.has(key)) continue; // only new contacts count
          if (part.spec.type === 'bumper') {
            // Kick along the pad's normal (local +y), only when hit on its face side.
            const { sin, cos } = angleEntry(part.spec.rot);
            const nx = -sin;
            const ny = cos;
            const p = part.body.translation();
            const q = d.body.translation();
            if ((q.x - p.x) * nx + (q.y - p.y) * ny <= 0) continue;
            const v = d.body.linvel();
            d.body.setLinvel(
              { x: v.x + nx * BUMPER_KICK_MPS, y: v.y + ny * BUMPER_KICK_MPS, z: 0 },
              true,
            );
          }
        }
      }
      wasTouching = nowTouching;

      // Cups: a ball's centre resting inside the cup for CUP_REST_STEPS in a row.
      for (const cup of cups) {
        if (fired.has(cup.spec.id)) continue;
        const { sin, cos } = angleEntry(cup.spec.rot);
        const c = cup.body.translation();
        let resting = false;
        for (const d of dynamics) {
          if (d.spec.type !== 'ball') continue;
          const t = d.body.translation();
          const dx = (t.x - c.x) * MM_PER_M;
          const dy = (t.y - c.y) * MM_PER_M;
          const lx = dx * cos + dy * sin;
          const ly = -dx * sin + dy * cos;
          const inside =
            Math.abs(lx) < CUP.innerHalf && ly > -CUP.halfHeight + CUP.wall && ly < CUP.halfHeight;
          const v = d.body.linvel();
          if (inside && Math.sqrt(v.x * v.x + v.y * v.y) < CUP_REST_SPEED_MPS) resting = true;
        }
        const n = resting ? (cupRest.get(cup.spec.id) ?? 0) + 1 : 0;
        cupRest.set(cup.spec.id, n);
        if (n >= CUP_REST_STEPS) fire(cup, step, 0);
      }
    },
    takeStrikes() {
      const out = strikes;
      strikes = [];
      return out;
    },
    take() {
      const out = pending;
      pending = [];
      return out;
    },
  };
}
