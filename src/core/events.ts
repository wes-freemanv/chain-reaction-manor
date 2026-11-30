// Typed game events (tech.md rule 9). The game emits; render, UI (and later audio) subscribe.

export type RunSub = 'arming' | 'playing' | 'paused';
export type RefusalReason =
  'overlap' | 'outOfBounds' | 'trayEmpty' | 'locked' | 'nothingSelected' | 'fixedMaterial';

export type GameEvents = {
  modeChanged: { mode: 'build' | 'run'; sub: RunSub | null };
  runArming: { ticks: number };
  runStarted: Record<string, never>;
  runEnded: { step: number; reason: 'settled' | 'timeCap' };
  buildChanged: Record<string, never>;
  placementRefused: { reason: RefusalReason };
};
