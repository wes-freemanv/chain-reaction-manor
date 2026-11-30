// Game mode FSM: build -> run(arming) -> run(playing) <-> run(paused) -> build.
import type { RunSub } from '../core/events.ts';

export type Mode = { kind: 'build' } | { kind: 'run'; sub: RunSub };

export const BUILD: Mode = { kind: 'build' };

/** Space: start a run from build, skip arming, or toggle pause. */
export function onRunPause(mode: Mode): Mode {
  if (mode.kind === 'build') return { kind: 'run', sub: 'arming' };
  return { kind: 'run', sub: mode.sub === 'playing' ? 'paused' : 'playing' };
}
