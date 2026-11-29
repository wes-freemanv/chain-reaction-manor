import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixtureSim, runTo } from '../helpers/fixture.ts';

const tiltDeg = (qz: number, qw: number) => Math.abs((2 * Math.atan2(qz, qw) * 180) / Math.PI);

test('bodies stay on the board plane', async () => {
  const sim = await fixtureSim();
  runTo(sim, 1200);
  const dynamic = sim.readBodies().filter((b) => b.dynamic);
  assert.ok(dynamic.length >= 6, 'ball + 5 dominoes');
  for (const b of dynamic) {
    assert.ok(Math.abs(b.z) < 1e-12, `body ${b.id} z=${b.z}`);
    assert.ok(Math.abs(b.qx) < 1e-12 && Math.abs(b.qy) < 1e-12, `body ${b.id} tilted off-plane`);
  }
  sim.dispose();
});

test('fixture ball reaches the dominoes and topples all five', async () => {
  const sim = await fixtureSim();
  runTo(sim, 1200);
  const dominoes = sim.readBodies().filter((b) => b.dynamic && b.type === 'box');
  assert.equal(dominoes.length, 5);
  for (const d of dominoes) {
    assert.ok(tiltDeg(d.qz, d.qw) > 45, `domino ${d.id} still standing`);
  }
  sim.dispose();
});
