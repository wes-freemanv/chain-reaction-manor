// Milestone 05: bell and cup goals fire deterministically, once, and only when earned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim, type Sim } from '../../src/sim/sim.ts';
import type { PartSpec } from '../../src/sim/parts.ts';

const R = await initRapier();
const floor: PartSpec = {
  id: 1,
  type: 'static-box',
  x: 0,
  y: -50,
  rot: 0,
  hw: 20000,
  hh: 50,
  mat: 'wood',
};
const woodBall = (id: number, x: number, y: number): PartSpec => ({
  id,
  type: 'ball',
  x,
  y,
  rot: 0,
  r: 40,
  mat: 'wood',
});

function collectHits(sim: Sim, steps: number) {
  const hits: { id: number; kind: string; step: number }[] = [];
  for (let i = 0; i < steps; i++) {
    sim.step();
    hits.push(...sim.takeGoalHits());
  }
  return hits;
}

test('bell', () => {
  // Bell (hw 60, hh 90) standing on the floor at x = 0.
  const bell: PartSpec = { id: 2, type: 'bell', x: 0, y: 90, rot: 0 };
  // Struck: a ball rolling in at 1.5 m/s.
  const struck = createSim(R, [floor, bell, woodBall(3, -600, 40)]);
  struck.setLinvel(3, 1.5, 0);
  const hits = collectHits(struck, 360);
  struck.dispose();
  assert.deepEqual(
    hits.map((h) => [h.id, h.kind]),
    [[2, 'bell']],
    'rings exactly once',
  );

  // Set down against it at rest: never rings.
  const resting = createSim(R, [floor, bell, woodBall(3, -100, 40)]);
  assert.deepEqual(collectHits(resting, 360), []);
  resting.dispose();
});

test('cup', () => {
  // Cup on the floor: bottom at y = 0..20, walls to y = 160, inner width 160 (|x| < 80).
  const cup: PartSpec = { id: 2, type: 'cup', x: 0, y: 80, rot: 0 };
  const sim = createSim(R, [floor, cup, woodBall(3, 0, 600)]);
  const hits: { step: number }[] = [];
  let landed = -1;
  for (let i = 0; i < 600; i++) {
    sim.step();
    const b = sim.readBodies().find((s) => s.id === 3)!;
    if (landed < 0 && b.y < 0.1) landed = sim.stepCount;
    hits.push(...sim.takeGoalHits());
  }
  sim.dispose();
  assert.equal(hits.length, 1, 'fires once');
  assert.ok(
    hits[0].step >= landed + 60,
    `fires after 0.5 s of rest (landed ${landed}, hit ${hits[0].step})`,
  );

  // A ball resting just outside the cup never fires it.
  const outside = createSim(R, [floor, cup, woodBall(3, 200, 40)]);
  assert.deepEqual(collectHits(outside, 300), []);
  outside.dispose();
});
