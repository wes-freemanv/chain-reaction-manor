// Regenerates tests/golden/domino-run.json. Only run this deliberately: changing the golden
// hash means the simulation changed and existing replay codes will break. Review the diff.
import { writeFileSync } from 'node:fs';
import { fixtureSim, runTo } from '../helpers/fixture.ts';
import { checkpointHashes } from '../../src/sim/hash.ts';
import { initRapier } from '../../src/sim/physics.ts';

const R = await initRapier();
const sim = await fixtureSim();
runTo(sim, 1200);
const golden = { fixture: 'domino-run', rapier: R.version(), hashes: await checkpointHashes(sim) };
sim.dispose();
const path = new URL('../golden/domino-run.json', import.meta.url);
writeFileSync(path, JSON.stringify(golden, null, 2) + '\n');
console.log(JSON.stringify(golden, null, 2));
