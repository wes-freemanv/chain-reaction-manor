// Robustness seal worker (milestone 10; tech.md rule 6): runs the 20 jittered headless re-runs
// off the main thread so the page stays smooth.
import { initRapier } from '../sim/physics.ts';
import { checkRobustness } from '../sim/robustness.ts';
import type { PartSpec } from '../sim/parts.ts';

self.onmessage = async (
  e: MessageEvent<{ levelParts: PartSpec[]; playerParts: PartSpec[]; seed: number }>,
) => {
  const R = await initRapier();
  const { levelParts, playerParts, seed } = e.data;
  self.postMessage(checkRobustness(R, levelParts, playerParts, seed));
};
