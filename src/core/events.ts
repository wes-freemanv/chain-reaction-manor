// Typed game events (tech.md rule 9). The game emits; render, UI (and later audio) subscribe.

export type RunSub = 'arming' | 'playing' | 'paused';
export type RefusalReason =
  'overlap' | 'outOfBounds' | 'trayEmpty' | 'locked' | 'nothingSelected' | 'fixedMaterial';

export type GameEvents = {
  modeChanged: { mode: 'build' | 'run'; sub: RunSub | null };
  runArming: { ticks: number };
  runStarted: Record<string, never>;
  /** works: the level has goals and every one fired this run. */
  runEnded: { step: number; reason: 'settled' | 'timeCap'; works: boolean };
  /** A goal fired (once per run). all: this hit completes every goal (Works). */
  goalHit: { id: number; kind: 'bell' | 'cup'; step: number; all: boolean };
  buildChanged: Record<string, never>;
  placementRefused: { reason: RefusalReason };
};
