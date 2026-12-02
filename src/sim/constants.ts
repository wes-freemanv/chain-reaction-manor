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

/**
 * Material tuning (milestone 04). friction/restitution are per-material coefficients that
 * Rapier multiplies together (CoefficientCombineRule.Multiply), so each is the square root of
 * the like-on-like target (selfFriction/selfRestitution). Written as literals: `**` is banned
 * in sim/. density is effective kg/m^3. rolling is the dimensionless rolling-resistance
 * coefficient c_rr (Rapier has none): a ball touching a surface decelerates by c_rr * g, a
 * small constant set by gravity, not by speed (playtest 2026-12-01: sanded wood rolls freely).
 * linearDamping is linear air drag (1/s). airDrag is quadratic air drag, c in a = -c |v| v
 * (1/m, = rho Cd A / 2m): gentle at low speed, realistic at high speed. shellArealDensity > 0
 * marks a hollow ball (kg/m^2).
 */
export const MATERIAL_TABLE = {
  wood: {
    label: 'Wood',
    density: 700,
    friction: 0.67082,
    restitution: 0.67082,
    selfFriction: 0.45,
    selfRestitution: 0.45,
    rolling: 0.002,
    linearDamping: 0,
    shellArealDensity: 0,
    airDrag: 0,
  },
  steel: {
    label: 'Steel',
    density: 7800,
    friction: 0.59161,
    restitution: 0.74162,
    selfFriction: 0.35,
    selfRestitution: 0.55,
    rolling: 0.001,
    linearDamping: 0,
    shellArealDensity: 0,
    airDrag: 0,
  },
  rubber: {
    label: 'Rubber',
    density: 1100,
    friction: 1.0,
    restitution: 0.89443,
    selfFriction: 1.0,
    selfRestitution: 0.8,
    rolling: 0.01,
    linearDamping: 0,
    shellArealDensity: 0,
    airDrag: 0,
  },
  ice: {
    label: 'Ice',
    density: 917,
    friction: 0.14142,
    restitution: 0.44721,
    selfFriction: 0.02,
    selfRestitution: 0.2,
    rolling: 0.0005,
    linearDamping: 0,
    shellArealDensity: 0,
    airDrag: 0,
  },
  felt: {
    label: 'Felt',
    density: 300,
    friction: 0.89443,
    restitution: 0.22361,
    selfFriction: 0.8,
    selfRestitution: 0.05,
    rolling: 0.3,
    linearDamping: 0,
    shellArealDensity: 0,
    airDrag: 0,
  },
  golf: {
    label: 'Golf',
    density: 1186,
    friction: 0.67082,
    restitution: 0.88318,
    selfFriction: 0.45,
    selfRestitution: 0.78,
    rolling: 0.002,
    linearDamping: 0.02,
    shellArealDensity: 0,
    airDrag: 0,
  },
  celluloid: {
    label: 'Ping-pong',
    density: 0,
    // Slick on purpose: with real friction a struck hollow ball loses 40% of its speed
    // spinning up; a slick shell skids on and stays zippy (playtest 2026-11-30).
    friction: 0.1,
    restitution: 0.92195,
    selfFriction: 0.01,
    selfRestitution: 0.85,
    rolling: 0.003,
    linearDamping: 0,
    shellArealDensity: 0.53715, // 2.7 g at r = 20 mm
    // rho 1.2 kg/m^3, Cd 0.5, A = pi (0.02 m)^2, m = 2.7 g -> 0.1396 1/m (terminal ~8.4 m/s).
    airDrag: 0.1396,
  },
} as const;
/** A ball counts as touching a surface (for rolling resistance) within this gap, m. */
export const ROLLING_CONTACT_GAP_M = 0.002;
/** Hollow-sphere inertia factor (I = 2/3 m r^2) and pi, as literals for sim/. */
export const SHELL_INERTIA_FACTOR = 0.6666666666666666;
export const PI = 3.141592653589793;

/** Domino density, kg/m³: balsa-light wood. At wood's 700 a domino (20 x 200 x 100 mm)
 * weighs 280 g, six times a golf ball, so a golf ball hitting it 21 mm up needed about
 * 2 m/s to tip it. At 160 it weighs 64 g and tips at about 1 m/s (playtest 2026-11-30). */
export const DOMINO_DENSITY = 160;

/** Placement grid: 10 mm by default, Shift = free 1 mm placement. Milestone 02 started at
 * 100 mm; playtest 2026-11-30 asked for finer positioning. */
export const GRID_MM = 10;
/** Surface snap for loose parts: settle down onto a surface up to this far below, or lift
 * out of one up to SURFACE_LIFT_MM, so parts start at rest instead of dropping. */
export const SURFACE_SNAP_MM = 150;
export const SURFACE_LIFT_MM = 60;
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
/** Rooms (milestone 12): one Z / C tilt step, degrees. 15° made every ramp too steep to
 * steer a ball onto the test room's bell; working ramps there tilt 5–10°. */
export const TILT_STEP_DEG = 5;

// ---- Milestone 05: fun parts and goals ------------------------------------------------------

/** Bumper pad half-size, mm, and the kick (m/s along the pad normal) on each new contact. */
export const BUMPER_HALF_MM = { hw: 150, hh: 20 } as const;
export const BUMPER_KICK_MPS = 2.5;
/** Funnel: 440 mm mouth, 120 mm neck, 300 mm tall. Walls are 20 mm thick; wallDeg is the
 * right wall's angle (the left wall mirrors it), wallHalfLength spans neck to mouth. */
export const FUNNEL = {
  neckHalf: 60,
  mouthHalf: 220,
  halfHeight: 150,
  wallHalf: 10,
  wallDeg: 62, // atan2(300, 160) ≈ 61.9°
  wallHalfLength: 172, // hypot(160, 300) / 2 = 170, plus a little overlap
} as const;
/** Curved chute: quarter circle of radius 600 mm in 2° segments (10° made spinning balls
 * rattle over the joints), 20 mm thick. */
export const CHUTE_RADIUS_MM = 600;
export const CHUTE_SEGMENT_DEG = 2;
export const CHUTE_WALL_HALF_MM = 10;
/** Segment half-length: covers its arc (610 mm × tan 1° ≈ 10.6 mm) with a little overlap. */
export const CHUTE_SEGMENT_HALF_MM = 13;
/** Chutes guide rather than bounce: their surfaces absorb bounce (restitution 0). With wood's
 * bounce, balls hopped down the curve and left it at odd angles (playtest 2026-11-30). */
export const CHUTE_RESTITUTION = 0;
/** Chute physics surface: one smooth trimesh with a vertex every this many degrees. */
export const CHUTE_SURFACE_STEP_DEG = 1;
/** Flat exit lip at the bottom end so a spinning ball rolls off cleanly, mm. */
export const CHUTE_LIP_HALF_MM = 40;
/** Bell goal half-size (physics box), mm, and the strike speed that rings it. A strike is
 * measured from the jolt the bell receives (contact impulse / (mass × (1 + bounce))), so a
 * ball knocked into it by another counts, and resting contact (≈ g·dt) never does. */
export const BELL_HALF_MM = { hw: 60, hh: 90 } as const;
export const BELL_STRIKE_SPEED_MPS = 0.12;
/** After a strike the bell can ring again this many steps later (one hit spans a few steps). */
export const BELL_RESTRIKE_STEPS = 24;
/** Cup goal: 160 mm inside, 20 mm walls, 160 mm tall; fires after a ball rests inside. */
export const CUP = { innerHalf: 80, wall: 20, halfHeight: 80 } as const;
export const CUP_REST_SPEED_MPS = 0.05;
export const CUP_REST_STEPS = 60;
/** A body counts as touching a goal or bumper within this gap, m. */
export const TOUCH_GAP_M = 0.002;

// ---- Milestone 06: level editor --------------------------------------------------------------

/** Editor resize step and minimum, as half-sizes in mm (so the full size changes by 10 mm). */
export const RESIZE_STEP_HALF_MM = 5;
export const RESIZE_MIN_HALF_MM = 5;

/** A run has settled when every material body moved slower than these for SETTLE_STEPS steps
 * in a row (they never sleep; legacy bodies still use Rapier's sleeping). */
export const SETTLE_SPEED_MPS = 0.005;
export const SETTLE_SPIN_RADPS = 0.1;
export const SETTLE_STEPS = 60;

// ---- Milestone 10: medals ---------------------------------------------------------------------

/** Part costs (Elegance): the player's total must be within the level's budget. */
export const PART_COSTS = {
  domino: 1,
  box: 1,
  plank: 2,
  'golf-ball': 2,
  'ping-pong-ball': 2,
  ball: 3,
  funnel: 3,
  bumper: 4,
  chute: 4,
  bell: 0,
  cup: 0,
} as const;
/** Spectacle = types × W_TYPES + links × W_LINKS + airtime (s) × W_AIRTIME, rounded down. */
export const SPECTACLE_W_TYPES = 3;
export const SPECTACLE_W_LINKS = 1;
export const SPECTACLE_W_AIRTIME = 2;
/** A part counts as moving above this speed, and as at rest below REST (m/s). */
export const SPECTACLE_MOVING_MPS = 0.2;
export const SPECTACLE_REST_MPS = 0.05;
/** Robustness seal: re-runs, jitter fraction of a part's size (min 1 mm) and of its density. */
export const ROBUSTNESS_RUNS = 20;
export const ROBUSTNESS_JITTER = 0.02;
/** A robustness run (and any headless verdict) gives up after this long, in steps. */
export const ROBUSTNESS_MAX_STEPS = 60 * 120;
