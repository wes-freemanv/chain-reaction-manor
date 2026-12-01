// Headless game core: owns the mode FSM, the build state and the current run's sim.
// Consumes semantic actions, steps the sim at the fixed rate, and emits events. No DOM, no
// three, so the whole Build -> Run -> Reset loop is testable in Node.
import type { Rapier } from '../sim/physics.ts';
import { createSim, type Sim } from '../sim/sim.ts';
import type { LevelDef } from '../levels/types.ts';
import type { Action } from '../core/actions.ts';
import type { GameEvents } from '../core/events.ts';
import { EventBus } from '../core/event-bus.ts';
import {
  ROTATE_COARSE_DEG,
  ROTATE_FINE_DEG,
  RUN_ARMING_TICKS,
  RUN_TIME_CAP_STEPS,
} from '../sim/constants.ts';
import { BuildState, type EditResult } from './build-state.ts';
import { BUILD, onRunPause, type Mode } from './game-mode.ts';

export type { Mode } from './game-mode.ts';

export interface GameOptions {
  armingTicks?: number;
  runCapSteps?: number;
  checkpoints?: readonly number[];
}

const DEFAULT_CHECKPOINTS = [600, 1200];

export class Game {
  readonly R: Rapier;
  readonly level: LevelDef;
  readonly bus: EventBus<GameEvents>;
  readonly opts: GameOptions;
  readonly build: BuildState;
  mode: Mode = BUILD;
  sim: Sim | null = null;
  ended: GameEvents['runEnded'] | null = null;
  /** Goals fired in the current run, by part ID. */
  readonly firedGoals = new Set<number>();
  private armingLeft = 0;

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

  /** Applies one action. Returns false when it was refused or not applicable. */
  dispatch(action: Action): boolean {
    switch (action.type) {
      case 'cursorMove':
        this.build.cursorMove(action.x, action.y);
        return true;
      case 'toggleSnap':
        this.build.setSnap(action.held);
        return true;
      case 'pan':
      case 'zoom':
        return true; // camera-only; handled by render
      case 'runPause':
        this.runPause();
        return true;
      case 'reset':
        return this.reset();
    }
    // Everything else edits the build: locked while running.
    if (this.mode.kind !== 'build') return false;
    const b = this.build;
    let result: EditResult;
    switch (action.type) {
      case 'pick':
        result = b.pick(action.slot);
        break;
      case 'place':
        result = b.press();
        break;
      case 'release':
        result = b.release();
        break;
      case 'cancel':
        result = b.cancel();
        break;
      case 'delete':
        result = b.delete();
        break;
      case 'swapMaterial':
        result = b.swapMaterial(action.dir);
        break;
      case 'resize':
        result = b.resize(action.axis, action.dir);
        break;
      case 'rotateCoarse':
        result = b.rotate(action.dir * ROTATE_COARSE_DEG);
        break;
      case 'rotateFine':
        result = b.rotate(action.dir * ROTATE_FINE_DEG);
        break;
    }
    if (result.ok) {
      this.bus.emit('buildChanged', {});
      return true;
    }
    if (
      result.reason !== 'nothingSelected' &&
      !(result.reason === 'notResizable' && !this.level.editor)
    )
      this.bus.emit('placementRefused', { reason: result.reason });
    return false;
  }

  /** One fixed tick (1/120 s): counts down arming, or advances the sim one step. */
  tick(): void {
    if (this.mode.kind !== 'run') return;
    if (this.mode.sub === 'arming') {
      if (--this.armingLeft <= 0) this.setPlaying();
      return;
    }
    if (this.mode.sub !== 'playing' || this.ended || !this.sim) return;
    this.sim.step();
    for (const strike of this.sim.takeBellStrikes()) this.bus.emit('bellStruck', strike);
    for (const hit of this.sim.takeGoalHits()) {
      this.firedGoals.add(hit.id);
      this.bus.emit('goalHit', { ...hit, all: this.allGoalsFired() });
    }
    const cap = this.opts.runCapSteps ?? RUN_TIME_CAP_STEPS;
    const reason = this.sim.allDynamicSleeping()
      ? 'settled'
      : this.sim.stepCount >= cap
        ? 'timeCap'
        : null;
    if (reason) {
      this.ended = { step: this.sim.stepCount, reason, works: this.allGoalsFired() };
      this.bus.emit('runEnded', this.ended);
    }
  }

  /** Goal part IDs of this level (ascending). */
  goalIds(): number[] {
    // Level goals, plus goals placed in the level editor (milestone 06).
    return this.build
      .allParts()
      .filter((p) => p.type === 'bell' || p.type === 'cup')
      .map((p) => p.id)
      .sort((a, b) => a - b);
  }

  /** True when the level has goals and every one has fired this run. */
  allGoalsFired(): boolean {
    const ids = this.goalIds();
    return ids.length > 0 && ids.every((id) => this.firedGoals.has(id));
  }

  private runPause(): void {
    const next = onRunPause(this.mode);
    if (this.mode.kind === 'build') {
      this.build.cancel();
      this.sim = createSim(this.R, this.build.allParts(), {
        checkpoints: this.opts.checkpoints ?? DEFAULT_CHECKPOINTS,
      });
      this.ended = null;
      this.firedGoals.clear();
      this.armingLeft = this.opts.armingTicks ?? RUN_ARMING_TICKS;
      if (this.armingLeft <= 0) return this.setPlaying();
      this.setMode(next);
      this.bus.emit('runArming', { ticks: this.armingLeft });
      return;
    }
    if (this.mode.sub === 'arming') return this.setPlaying();
    this.setMode(next);
  }

  private setPlaying(): void {
    this.armingLeft = 0;
    this.setMode({ kind: 'run', sub: 'playing' });
    this.bus.emit('runStarted', {});
  }

  /** Reset = discard the run and rebuild from the part list next time (tech.md rule 5). */
  private reset(): boolean {
    if (this.mode.kind !== 'run') return false;
    this.sim?.dispose();
    this.sim = null;
    this.ended = null;
    this.firedGoals.clear();
    this.setMode(BUILD);
    return true;
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.bus.emit('modeChanged', {
      mode: mode.kind,
      sub: mode.kind === 'run' ? mode.sub : null,
    });
  }
}
