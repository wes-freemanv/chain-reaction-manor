// Typed game events (tech.md rule 9). The game emits; render, UI (and later audio) subscribe.

export type RunSub = 'arming' | 'playing' | 'paused';
export type RefusalReason =
  | 'overlap'
  | 'outOfBounds'
  | 'trayEmpty'
  | 'locked'
  | 'nothingSelected'
  | 'fixedMaterial'
  | 'notResizable'
  /** Lift and tilt only exist in 3D rooms (milestone 12). */
  | 'notInRoom';

export type GameEvents = {
  modeChanged: { mode: 'build' | 'run'; sub: RunSub | null };
  runArming: { ticks: number };
  runStarted: Record<string, never>;
  /** works: the level has goals and every one fired this run. */
  runEnded: { step: number; reason: 'settled' | 'timeCap'; works: boolean };
  /** A goal fired (once per run). all: this hit completes every goal (Works). speed: the
   * bell's strike speed, m/s (0 for a cup). */
  goalHit: { id: number; kind: 'bell' | 'cup'; step: number; speed: number; all: boolean };
  /** Every bell strike (playtest 2026-12-01): the ding and swing, not only the goal-firing
   * first one. speed: strike speed, m/s. */
  bellStruck: { id: number; step: number; speed: number };
  buildChanged: Record<string, never>;
  placementRefused: { reason: RefusalReason };
};
