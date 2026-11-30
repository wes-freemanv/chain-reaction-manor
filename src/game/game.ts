import type { Rapier } from '../sim/physics.ts';
import type { Sim } from '../sim/sim.ts';
import type { LevelDef } from '../levels/types.ts';
import type { Action } from '../core/actions.ts';
import type { GameEvents, RunSub } from '../core/events.ts';
import { EventBus } from '../core/event-bus.ts';
import { BuildState } from './build-state.ts';

export interface GameOptions {
  armingTicks?: number;
  runCapSteps?: number;
  checkpoints?: readonly number[];
}
export type Mode = { kind: 'build' } | { kind: 'run'; sub: RunSub };

export class Game {
  readonly build: BuildState;
  mode: Mode = { kind: 'build' };
  sim: Sim | null = null;
  readonly R: Rapier;
  readonly level: LevelDef;
  readonly bus: EventBus<GameEvents>;
  readonly opts: GameOptions;
  constructor(
    R: Rapier,
    level: LevelDef,
    bus = new EventBus<GameEvents>(),
    opts: GameOptions = {},
  ) {
    this.R = R;
    this.level = level;
    this.bus = bus;
    this.opts = opts;
    this.build = new BuildState(level);
  }
  dispatch(_action: Action): boolean {
    throw new Error('not implemented');
  }
  tick(): void {
    throw new Error('not implemented');
  }
}
