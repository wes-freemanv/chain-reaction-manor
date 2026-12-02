// Regenerates tests/golden/domino-run.json and tests/golden/tabletop.json (3D, milestone 12). Only run this deliberately: changing the golden
// hash means the simulation changed and existing replay codes will break. Review the diff.
import { writeFileSync } from 'node:fs';
import { fixtureSim, runTo } from '../helpers/fixture.ts';
import { checkpointHashes } from '../../src/sim/hash.ts';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim } from '../../src/sim/sim.ts';
import { ROOM_TEST_BOUNDS, TABLETOP } from '../../src/sim/fixtures/tabletop.ts';
import { CHECKPOINTS } from '../helpers/fixture.ts';

const R = await initRapier();
const sim = await fixtureSim();
runTo(sim, 1200);
const golden = { fixture: 'domino-run', rapier: R.version(), hashes: await checkpointHashes(sim) };
sim.dispose();
const path = new URL('../golden/domino-run.json', import.meta.url);
writeFileSync(path, JSON.stringify(golden, null, 2) + '\n');
console.log(JSON.stringify(golden, null, 2));

const room = createSim(R, TABLETOP, {
  space: '3d',
  room: ROOM_TEST_BOUNDS,
  checkpoints: CHECKPOINTS,
});
runTo(room, 1200);
const tabletop = { fixture: 'tabletop', rapier: R.version(), hashes: await checkpointHashes(room) };
room.dispose();
writeFileSync(
  new URL('../golden/tabletop.json', import.meta.url),
  JSON.stringify(tabletop, null, 2) + '\n',
);
console.log(JSON.stringify(tabletop, null, 2));
