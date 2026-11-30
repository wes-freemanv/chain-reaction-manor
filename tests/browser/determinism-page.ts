// Runs the milestone 01 fixture in the browser with the exact sim code the game uses and
// exposes the checkpoint hashes for scripts/determinism-browser.mjs to compare to the golden.
import { initRapier } from '../../src/sim/physics.ts';
import { createSim } from '../../src/sim/sim.ts';
import { checkpointHashes } from '../../src/sim/hash.ts';
import { DOMINO_RUN } from '../../src/sim/fixtures/domino-run.ts';

declare global {
  interface Window {
    runDeterminism?: () => Promise<{ rapier: string; hashes: Record<string, string> }>;
  }
}

window.runDeterminism = async () => {
  const R = await initRapier();
  const sim = createSim(R, DOMINO_RUN, { checkpoints: [120, 600, 1200] });
  while (sim.stepCount < 1200) sim.step();
  const hashes = await checkpointHashes(sim);
  sim.dispose();
  return { rapier: R.version(), hashes };
};
