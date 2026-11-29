import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fixtureSim, runTo, CHECKPOINTS } from '../helpers/fixture.ts';
import { checkpointHashes } from '../../src/sim/hash.ts';
import { DOMINO_RUN } from '../../src/sim/fixtures/domino-run.ts';

const GOLDEN = new URL('../golden/domino-run.json', import.meta.url);

async function hashesFor(parts = DOMINO_RUN) {
  const sim = await fixtureSim(parts);
  runTo(sim, 1200);
  const hashes = await checkpointHashes(sim);
  sim.dispose();
  return hashes;
}

test('matches golden hash in Node', async () => {
  assert.ok(existsSync(GOLDEN), 'golden file missing: run `npm run golden:update` and review it');
  const golden = JSON.parse(readFileSync(GOLDEN, 'utf8'));
  const first = await hashesFor();
  assert.deepEqual(Object.keys(first).map(Number), [...CHECKPOINTS]);
  assert.deepEqual(first, golden.hashes);

  // Rebuild in the same process (fresh world, same part list) must match too.
  const sim = await fixtureSim();
  runTo(sim, 600);
  sim.rebuild();
  runTo(sim, 1200);
  assert.deepEqual(await checkpointHashes(sim), golden.hashes);
  sim.dispose();
});

test('creation order is independent of input order', async () => {
  const shuffled = [...DOMINO_RUN].reverse();
  shuffled.push(shuffled.shift()!);
  assert.notDeepEqual(
    shuffled.map((p) => p.id),
    DOMINO_RUN.map((p) => p.id),
  );
  assert.deepEqual(await hashesFor(shuffled), await hashesFor());
});
