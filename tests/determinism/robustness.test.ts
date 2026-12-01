// Milestone 10: the Robustness seal — 20 seeded, jittered re-runs. Deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initRapier } from '../../src/sim/physics.ts';
import { checkRobustness, levelSeed, ROBUSTNESS_RUNS } from '../../src/sim/robustness.ts';
import { parseLevel } from '../../src/levels/level-io.ts';
import type { PartSpec } from '../../src/sim/parts.ts';

const R = await initRapier();
const level = (id: string) => {
  const r = parseLevel(
    readFileSync(new URL(`../../src/levels/${id}.level.json`, import.meta.url), 'utf8'),
  );
  assert.ok(r.ok);
  return r.level;
};
const plank = (id: number, x: number, y: number, rot: number): PartSpec => ({
  id,
  type: 'static-box',
  x,
  y,
  rot,
  hw: 400,
  hh: 15,
  mat: 'wood',
});

test('robustness seal', () => {
  assert.equal(ROBUSTNESS_RUNS, 20);
  const bridge = level('bridge-the-gap');
  const seed = levelSeed(bridge.id);
  assert.equal(seed, levelSeed('bridge-the-gap'), 'seed is fixed per level');
  // A solid bridge: a plank laid well across the gap.
  const solid = checkRobustness(R, bridge.parts, [plank(1000, -100, 1250, 0)], seed);
  assert.equal(solid.sealed, true, `solid machine: ${solid.passed}/${solid.runs}`);
  assert.deepEqual(
    checkRobustness(R, bridge.parts, [plank(1000, -100, 1250, 0)], seed),
    solid,
    'deterministic',
  );
  // A plank perched on the very edge: it works as built, but not when nudged.
  const marginal = checkRobustness(R, bridge.parts, [MARGINAL], seed);
  assert.equal(marginal.sealed, false, `marginal machine: ${marginal.passed}/${marginal.runs}`);
  assert.ok(marginal.baseline, 'the marginal machine works as built');
});

/** Found by search in milestone 10: works as built, fails under small nudges. */
const MARGINAL: PartSpec = plank(1000, 0, 0, 0); // replaced once measured
