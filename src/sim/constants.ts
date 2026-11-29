// Simulation tuning constants. SI units (m, kg, s). See docs/tech.md.

/** Fixed simulation rate. Never use a variable dt anywhere in sim/. */
export const SIM_HZ = 120;
export const SIM_DT = 1 / SIM_HZ;

/** Upper bound on sim steps per rendered frame, to avoid a spiral of death after a stall. */
export const MAX_STEPS_PER_FRAME = 8;

export const GRAVITY_Y = -9.81;
