// Milestone 12: full 3D physics in rooms. Garage levels stay 2.5D (golden unchanged).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim } from '../../src/sim/sim.ts';
import type { PartSpec } from '../../src/sim/parts.ts';
import { PART_KINDS } from '../../src/sim/catalog.ts';
import { checkpointHashes } from '../../src/sim/hash.ts';
import { ROOM_TEST_BOUNDS, TABLETOP } from '../../src/sim/fixtures/tabletop.ts';
import { CHECKPOINTS, runTo } from '../helpers/fixture.ts';

const R = await initRapier();
const GOLDEN = new URL('../golden/tabletop.json', import.meta.url);

const floor: PartSpec = {
  id: 1,
  type: 'static-box',
  x: 0,
  y: -50,
  rot: 0,
  hw: 3000,
  hh: 50,
  hd: 3000,
  mat: 'wood',
} as PartSpec;

/** A plank turned `yaw` degrees and tilted 15° (its local -x end high), and a ball on it. */
function rampRun(yaw: number): PartSpec[] {
  return [
    floor,
    { id: 2, type: 'static-box', x: 0, y: 300, z: 0, yaw, rot: 345, hw: 400, hh: 10, mat: 'wood' },
    // Above the plank's high end (local x = -300): world (-300 cos yaw, ·, 300 sin yaw).
    yaw === 45
      ? { id: 3, type: 'ball', x: -212, y: 460, z: 212, rot: 0, r: 40, mat: 'steel' }
      : { id: 3, type: 'ball', x: 0, y: 460, z: 300, rot: 0, r: 40, mat: 'steel' },
  ] as PartSpec[];
}

test('3D: a ball on a turned, tilted plank rolls off in depth; 2.5D keeps it at z = 0', () => {
  const sim3 = createSim(R, rampRun(45), { space: '3d' });
  for (let i = 0; i < 240; i++) sim3.step();
  const b3 = sim3.readBodies().find((b) => b.id === 3)!;
  assert.ok(b3.x > 0.05 && b3.z < -0.05, `moved toward +x / -z: x ${b3.x}, z ${b3.z}`);
  sim3.dispose();

  const sim2 = createSim(R, rampRun(45));
  for (let i = 0; i < 240; i++) {
    sim2.step();
    assert.equal(sim2.readBodies().find((b) => b.id === 3)!.z, 0, `2.5D z at step ${i + 1}`);
  }
  sim2.dispose();
});

test('3D: a domino row running along depth topples to the end', () => {
  const dominoes: PartSpec[] = [];
  for (let i = 0; i < 6; i++) {
    const d = PART_KINDS.domino.make(10 + i, 0, 101, 0, 'wood');
    dominoes.push({ ...d, z: -480 - i * 130, yaw: 90 });
  }
  const sim = createSim(R, [...rampRun(90), ...dominoes], { space: '3d' });
  for (let i = 0; i < 1200; i++) sim.step();
  const last = sim.readBodies().find((b) => b.id === 15)!;
  // Standing: qw ≈ cos(45°) about Y only. Toppled: its top dropped far below 200 mm.
  const tilt = 2 * Math.acos(Math.min(1, Math.sqrt(last.qw * last.qw + last.qy * last.qy)));
  assert.ok(tilt > Math.PI / 4, `last domino tipped (${((tilt * 180) / Math.PI).toFixed(1)}°)`);
  sim.dispose();
});

async function tabletopHashes() {
  const sim = createSim(R, TABLETOP, {
    space: '3d',
    room: ROOM_TEST_BOUNDS,
    checkpoints: CHECKPOINTS,
  });
  runTo(sim, 1200);
  const h = await checkpointHashes(sim);
  sim.dispose();
  return h;
}

test('the tabletop fixture is deterministic and matches its golden file', async () => {
  const a = await tabletopHashes();
  assert.deepEqual(await tabletopHashes(), a, 'same run twice');
  assert.ok(existsSync(GOLDEN), 'golden file missing: run `npm run golden:update` and review it');
  assert.deepEqual(a, JSON.parse(readFileSync(GOLDEN, 'utf8')).hashes);
});
