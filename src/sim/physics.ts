// Rapier bootstrap. sim/ must never import three (docs/tech.md rule 1).
import RAPIER from '@dimforge/rapier3d-deterministic-compat';
import { GRAVITY_Y, SIM_DT } from './constants.ts';

export type Rapier = typeof RAPIER;

let ready: Promise<Rapier> | null = null;

/** Loads the embedded WASM once. Safe to call repeatedly. */
export function initRapier(): Promise<Rapier> {
  ready ??= RAPIER.init().then(() => RAPIER);
  return ready;
}

export interface Sim {
  readonly world: InstanceType<Rapier['World']>;
  stepCount: number;
  step(): void;
}

export function createSim(R: Rapier): Sim {
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  world.timestep = SIM_DT;

  const sim: Sim = {
    world,
    stepCount: 0,
    step() {
      world.step();
      sim.stepCount += 1;
    },
  };
  return sim;
}
