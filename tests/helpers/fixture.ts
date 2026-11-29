import { initRapier } from '../../src/sim/physics.ts';
import { createSim, type Sim } from '../../src/sim/sim.ts';
import { DOMINO_RUN } from '../../src/sim/fixtures/domino-run.ts';
import type { PartSpec } from '../../src/sim/parts.ts';

export const CHECKPOINTS = [120, 600, 1200] as const;

export async function fixtureSim(parts: readonly PartSpec[] = DOMINO_RUN): Promise<Sim> {
  const R = await initRapier();
  return createSim(R, parts, { checkpoints: CHECKPOINTS });
}

export function runTo(sim: Sim, steps: number): void {
  while (sim.stepCount < steps) sim.step();
}
