// Run recording (milestone 11): every sim step's body poses, so the player can scrub back to
// any moment. The sim is deterministic, so the recording is the run's exact past and nothing
// is ever re-simulated or restored. Frames are packed Float32 (x, y, z, qx, qy, qz, qw, vx, vy, vz).
import type { BodyState } from '../sim/sim.ts';

const STRIDE = 10;

export function createTimeline(start: readonly BodyState[]) {
  const template = start.map(({ id, type, dynamic }) => ({ id, type, dynamic }));
  const frames: Float32Array[] = [];
  const pack = (bodies: readonly BodyState[]) => {
    const f = new Float32Array(bodies.length * STRIDE);
    bodies.forEach((b, i) => {
      f.set([b.x, b.y, b.z, b.qx, b.qy, b.qz, b.qw, b.vx, b.vy, b.vz], i * STRIDE);
    });
    return f;
  };
  frames.push(pack(start));

  return {
    /** Frames recorded (frame 0 is the run's start). */
    get length() {
      return frames.length;
    },
    push(bodies: readonly BodyState[]) {
      frames.push(pack(bodies));
    },
    frame(i: number): BodyState[] {
      const f = frames[Math.max(0, Math.min(frames.length - 1, i))];
      return template.map((t, j) => {
        const o = j * STRIDE;
        return {
          ...t,
          x: f[o],
          y: f[o + 1],
          z: f[o + 2],
          qx: f[o + 3],
          qy: f[o + 4],
          qz: f[o + 5],
          qw: f[o + 6],
          vx: f[o + 7],
          vy: f[o + 8],
          vz: f[o + 9],
        };
      });
    },
  };
}

export type Timeline = ReturnType<typeof createTimeline>;
