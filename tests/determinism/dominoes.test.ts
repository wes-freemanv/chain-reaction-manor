// Playtest 2026-11-30: "the domino did not fall when it was pushed" by a golf ball.
// Placed dominoes are balsa-light wood, so a rolling golf ball can tip one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim, type Sim } from '../../src/sim/sim.ts';
import type { PartSpec } from '../../src/sim/parts.ts';
import { PART_KINDS } from '../../src/sim/catalog.ts';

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
// A placed domino standing on the floor (hh 100), as surface snap leaves it.
const domino = (id: number, x: number) => PART_KINDS.domino.make(id, x, 101, 0, 'wood');
const golfBall = (id: number, x: number) => PART_KINDS['golf-ball'].make(id, x, 22, 0, 'golf');

function stepN(sim: Sim, n: number) {
  for (let i = 0; i < n; i++) sim.step();
}
/** Tilt from upright, whole degrees (tests only; not sim code). */
const tiltDeg = (sim: Sim, id: number) => {
  const b = sim.readBodies().find((e) => e.id === id)!;
  return Math.abs((2 * Math.atan2(b.qz, b.qw) * 180) / Math.PI);
};

test('a golf ball rolling at 1 m/s topples a placed domino', () => {
  const sim = createSim(R, [floor, golfBall(50, -200), domino(100, 0)]);
  sim.setLinvel(50, 1, 0);
  stepN(sim, 480);
  assert.ok(tiltDeg(sim, 100) > 45, `domino still standing (tilt ${tiltDeg(sim, 100)}°)`);
  sim.dispose();
});

test('a placed domino still stands untouched, and a row of them still chains', () => {
  const alone = createSim(R, [floor, domino(100, 0)]);
  stepN(alone, 240);
  assert.ok(tiltDeg(alone, 100) < 2, 'an untouched domino stays upright');
  alone.dispose();

  const row = [0, 1, 2, 3, 4].map((i) => domino(100 + i, i * 150));
  const sim = createSim(R, [floor, ...row]);
  sim.setLinvel(100, 0.1, 0, -1.5);
  stepN(sim, 600);
  for (const d of row) assert.ok(tiltDeg(sim, d.id) > 45, `domino ${d.id} still standing`);
  sim.dispose();
});
