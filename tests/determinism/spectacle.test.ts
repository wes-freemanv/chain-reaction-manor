// Milestone 10: the Spectacle measures — chain links, transfer types, airtime. Deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim } from '../../src/sim/sim.ts';
import type { PartSpec } from '../../src/sim/parts.ts';

const R = await initRapier();
const floor: PartSpec = {
  id: 1,
  type: 'static-box',
  x: 0,
  y: -50,
  rot: 0,
  hw: 5000,
  hh: 50,
  mat: 'wood',
};
const domino = (id: number, x: number): PartSpec => ({
  id,
  type: 'box',
  x,
  y: 100,
  rot: 0,
  hw: 10,
  hh: 100,
  mat: 'wood',
  density: 160,
});

function runFor(
  parts: PartSpec[],
  steps: number,
  setup?: (s: ReturnType<typeof createSim>) => void,
) {
  const sim = createSim(R, parts);
  setup?.(sim);
  for (let i = 0; i < steps; i++) sim.step();
  const s = sim.spectacle();
  sim.dispose();
  return s;
}

test('chain links and transfer types', () => {
  // A shelf 200 mm up feeds a ball into the top of a row of five dominoes.
  const parts: PartSpec[] = [
    floor,
    { id: 2, type: 'static-box', x: -800, y: 185, rot: 0, hw: 600, hh: 15, mat: 'wood' },
    { id: 3, type: 'ball', x: -1300, y: 240, rot: 0, r: 40, mat: 'wood' },
    ...[-180, -30, 120, 270, 420].map((x, i) => domino(10 + i, x)),
  ];
  const s = runFor(parts, 600, (sim) => sim.setLinvel(3, 1.5, 0, -37.5));
  assert.ok(s.links >= 5, `one link per domino (${s.links})`);
  assert.ok(s.types.includes('ball→domino'), `types ${s.types}`);
  assert.ok(s.types.includes('domino→domino'), `types ${s.types}`);
  // Deterministic.
  assert.deepEqual(
    runFor(parts, 600, (sim) => sim.setLinvel(3, 1.5, 0, -37.5)),
    s,
  );
});

test('airtime', () => {
  // A ball dropped 1 m: 0.44 s falling, plus its bounces (wood bounces ≈ 0.45), so about 0.9 s.
  const s = runFor(
    [floor, { id: 2, type: 'ball', x: 0, y: 1040, rot: 0, r: 40, mat: 'wood' }],
    240,
  );
  assert.ok(s.airtime > 0.7 && s.airtime < 1.2, `airtime ${s.airtime}`);
  assert.equal(s.score, Math.floor(s.types.length * 3 + s.links + s.airtime * 2));
});

test('devices count as links', () => {
  // A ball dropped onto a bumper: a ball→bumper link.
  const s = runFor(
    [
      floor,
      { id: 2, type: 'bumper', x: 0, y: 20, rot: 0, mat: 'rubber' },
      { id: 3, type: 'ball', x: 0, y: 600, rot: 0, r: 40, mat: 'wood' },
    ],
    240,
  );
  assert.ok(s.types.includes('ball→bumper'), `types ${s.types}`);
});
