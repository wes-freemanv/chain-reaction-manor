// The director camera (milestone 08): films a run like a multi-camera shoot instead of
// chasing the fastest body. Pure and render-only: it reads body positions and decides shots;
// nothing here can affect the simulation.
//
//   master – a wide establishing frame of the whole machine, at Run start and once
//            everything settles; after MASTER_ESTABLISH_S it cuts in closer to the action
//   action – frames the region where things move (bounding box of all moving bodies)
//   goal   – a closer frame of a goal and the ball heading for it
//
// Shots are held at least MIN_SHOT_S. A cut is instant and goes to a different camera angle.
// Within a shot the camera may drift slowly toward the action (speed-capped).
import { frameBox, type CameraTarget, type FollowBody } from './camera-math.ts';

export interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface DirectorOptions {
  aspect: number;
  bounds: Box;
  minHalfHeight: number;
  maxHalfHeight: number;
  /** Bodies slower than this (m/s) are not "action". */
  minSpeed: number;
}

/** Camera angles (degrees): yaw swings around the board, pitch looks down. Angle 0 is the
 * build view's straight side-on look. */
export const ANGLES: readonly { yaw: number; pitch: number }[] = [
  { yaw: 0, pitch: 3 },
  { yaw: -14, pitch: 8 },
  { yaw: 12, pitch: 4 },
  { yaw: -6, pitch: 14 },
  { yaw: 16, pitch: 10 },
];

/** Shortest hold before a cut while the action is still (partly) in frame, s. */
export const MIN_SHOT_S = 2.2;
/** Shortest hold before a cut when the action has left the frame entirely, s. */
export const MIN_HARD_CUT_S = 0.8;
/** The master is an establishing shot: after this long, if the action fills only part of it,
 * cut in closer, s. */
export const MASTER_ESTABLISH_S = 2.5;
/** Coverage: an action shot held this long while things still move cuts to a fresh angle, s. */
export const MAX_SHOT_S = 6;
/** Cut in from the master when the action's own framing is this much tighter. */
const CLOSER_FACTOR = 0.75;
/** Within-shot drift speed cap, m/s, and its spring rate. */
export const DRIFT_MAX_MPS = 0.35;
const DRIFT_OMEGA = 1.2;
/** Padding around framed content, m: wider than milestone 02's 0.4–0.6 ("further away"). */
const MASTER_PADDING = 0.9;
const ACTION_PADDING = 0.75;
const GOAL_PADDING = 0.45;
/** The action must stay inside this fraction of the frame's half-size, else a cut is due. */
const SAFE_FRACTION = 0.8;
/** Nothing moving for this long: back to the master shot, s. */
const SETTLE_S = 1;
/** A moving body this close to a goal (m), heading toward it, earns a goal close-up. */
const GOAL_NEAR_M = 0.8;
/** Bodies further than this outside the bounds have fallen off the board, m. */
const OFF_BOARD_M = 0.5;

export type ShotKind = 'master' | 'action' | 'goal';

export interface Shot {
  kind: ShotKind;
  target: CameraTarget;
  /** Index into ANGLES. */
  angle: number;
  /** Render time the shot started, s. */
  since: number;
}

export function createDirector(options: DirectorOptions) {
  let o = options;
  let shot: Shot = { kind: 'master', target: { x: 0, y: 1, halfHeight: 1.7 }, angle: 0, since: 0 };
  let master: CameraTarget = shot.target;
  let stillFor = 0;
  let cuts = 0;
  const cutTimes: number[] = [];

  const frame = (b: Box, padding: number) =>
    frameBox(b.minX, b.maxX, b.minY, b.maxY, { ...o, padding });
  /** Next angle in the rotation that differs from the current one. */
  const nextAngle = () => (shot.angle + 1) % ANGLES.length;
  const cut = (t: number, kind: ShotKind, target: CameraTarget, angle = nextAngle()) => {
    shot = { kind, target, angle, since: t };
    cuts += 1;
    cutTimes.push(t);
  };

  /** Fraction-of-frame test: is the box inside the shot's frame scaled by `f`? */
  const inside = (b: Box, f: number) => {
    const hh = shot.target.halfHeight * f;
    const hw = shot.target.halfHeight * o.aspect * f;
    const { x, y } = shot.target;
    return b.minX >= x - hw && b.maxX <= x + hw && b.minY >= y - hh && b.maxY <= y + hh;
  };
  const touches = (b: Box) => {
    const hh = shot.target.halfHeight;
    const hw = hh * o.aspect;
    const { x, y } = shot.target;
    return b.maxX >= x - hw && b.minX <= x + hw && b.maxY >= y - hh && b.minY <= y + hh;
  };

  return {
    get shot() {
      return shot;
    },
    get cuts() {
      return cuts;
    },
    get cutTimes(): readonly number[] {
      return cutTimes;
    },
    /** Viewport aspect changes with the window. */
    setAspect(aspect: number) {
      o = { ...o, aspect };
    },

    /** Run start: cut to the master shot of the whole machine (metres). */
    start(t: number, machine: Box): Shot {
      master = frame(machine, MASTER_PADDING);
      shot = { kind: 'master', target: master, angle: 0, since: t };
      stillFor = 0;
      cuts = 0;
      cutTimes.length = 0;
      return shot;
    },

    /** Advance one render frame. Returns the shot and whether it was a cut. */
    update(
      t: number,
      dt: number,
      bodies: readonly FollowBody[],
      goals: readonly { x: number; y: number }[],
    ): { shot: Shot; cut: boolean } {
      const held = t - shot.since;
      const moving = bodies.filter(
        (b) =>
          Math.sqrt(b.vx * b.vx + b.vy * b.vy) >= o.minSpeed &&
          b.x >= o.bounds.minX - OFF_BOARD_M &&
          b.x <= o.bounds.maxX + OFF_BOARD_M &&
          b.y >= o.bounds.minY - OFF_BOARD_M &&
          b.y <= o.bounds.maxY + OFF_BOARD_M,
      );

      if (moving.length === 0) {
        stillFor += dt;
        if (stillFor >= SETTLE_S && shot.kind !== 'master' && held >= MIN_HARD_CUT_S) {
          cut(t, 'master', master, 0);
          return { shot, cut: true };
        }
        return { shot, cut: false };
      }
      stillFor = 0;

      // Goal close-up: a moving body near a goal and heading toward it.
      for (const g of goals) {
        for (const b of moving) {
          const dx = g.x - b.x;
          const dy = g.y - b.y;
          const near = Math.sqrt(dx * dx + dy * dy) < GOAL_NEAR_M;
          if (!near || dx * b.vx + dy * b.vy <= 0) continue;
          if (shot.kind !== 'goal' && held >= MIN_HARD_CUT_S) {
            const box = {
              minX: Math.min(g.x, b.x),
              maxX: Math.max(g.x, b.x),
              minY: Math.min(g.y, b.y),
              maxY: Math.max(g.y, b.y),
            };
            cut(t, 'goal', frame(box, GOAL_PADDING));
            return { shot, cut: true };
          }
          if (shot.kind === 'goal') return { shot, cut: false }; // hold the close-up
        }
      }

      const action: Box = {
        minX: Math.min(...moving.map((b) => b.x)),
        maxX: Math.max(...moving.map((b) => b.x)),
        minY: Math.min(...moving.map((b) => b.y)),
        maxY: Math.max(...moving.map((b) => b.y)),
      };
      const actionFrame = frame(action, ACTION_PADDING);
      if (!inside(action, SAFE_FRACTION)) {
        const due = held >= MIN_SHOT_S || (!touches(action) && held >= MIN_HARD_CUT_S);
        if (due) {
          cut(t, 'action', actionFrame);
          return { shot, cut: true };
        }
      }
      // Establishing master: once it has played, cut in closer if the action is smaller.
      if (
        shot.kind === 'master' &&
        held >= MASTER_ESTABLISH_S &&
        actionFrame.halfHeight < shot.target.halfHeight * CLOSER_FACTOR
      ) {
        cut(t, 'action', actionFrame);
        return { shot, cut: true };
      }
      // Coverage: a long-held action shot cuts to a fresh angle on the same action.
      if (shot.kind === 'action' && held >= MAX_SHOT_S) {
        cut(t, 'action', actionFrame);
        return { shot, cut: true };
      }

      // Slow drift toward the action's centre (action shots only), speed-capped.
      if (shot.kind === 'action' && dt > 0) {
        const cx = (action.minX + action.maxX) / 2;
        const cy = (action.minY + action.maxY) / 2;
        let vx = (cx - shot.target.x) * DRIFT_OMEGA;
        let vy = (cy - shot.target.y) * DRIFT_OMEGA;
        const v = Math.sqrt(vx * vx + vy * vy);
        if (v > DRIFT_MAX_MPS) {
          vx *= DRIFT_MAX_MPS / v;
          vy *= DRIFT_MAX_MPS / v;
        }
        shot = {
          ...shot,
          target: { ...shot.target, x: shot.target.x + vx * dt, y: shot.target.y + vy * dt },
        };
      }
      return { shot, cut: false };
    },
  };
}
