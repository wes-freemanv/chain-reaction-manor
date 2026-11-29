// Simulation tuning constants. SI units (m, kg, s). See docs/tech.md.

/** Fixed simulation rate. Never use a variable dt anywhere in sim/. */
export const SIM_HZ = 120;
export const SIM_DT = 1 / SIM_HZ;

/** Upper bound on sim steps per rendered frame, to avoid a spiral of death after a stall. */
export const MAX_STEPS_PER_FRAME = 8;

export const GRAVITY_Y = -9.81;

/** Board geometry. Part specs use integer millimetres; buildWorld converts with `/ MM_PER_M`. */
export const MM_PER_M = 1000;
/** Half-depth (along Z) of box parts. Visual readability only; motion is locked to z = 0. */
export const BOX_HALF_DEPTH_MM = 50;

/** Placeholder per-type material properties for the milestone 01 test primitives. */
export const PRIMITIVE_MATERIALS = {
  ball: { density: 2000, friction: 0.5, restitution: 0.2 },
  box: { density: 700, friction: 0.5, restitution: 0.1 },
  'static-box': { density: 0, friction: 0.6, restitution: 0.1 },
} as const;
