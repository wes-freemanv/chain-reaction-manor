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

/** Placement grid (feel decision 2: 10 cm grid by default, Shift = free 1 mm placement). */
export const GRID_MM = 100;
/** Parts may touch; overlap only counts when penetration exceeds this. */
export const PLACEMENT_OVERLAP_TOLERANCE_MM = 1;
/** Rotation steps in whole degrees: Q/E coarse, Ctrl+scroll fine. */
export const ROTATE_COARSE_DEG = 15;
export const ROTATE_FINE_DEG = 1;
/** Part centres must stay inside the board. */
export const BOARD_BOUNDS_MM = { minX: -3000, maxX: 3000, minY: -100, maxY: 3000 } as const;

/** Run arming phase: fixed ticks with no physics while the camera fits the machine (~0.4 s). */
export const RUN_ARMING_TICKS = 48;
/** Generous run time cap (gameplan: 60 s sim time), in fixed steps. */
export const RUN_TIME_CAP_STEPS = 60 * SIM_HZ;
/** Player part IDs start here; level parts use 1..999. */
export const PLAYER_ID_START = 1000;
