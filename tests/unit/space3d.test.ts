// Milestone 12: 3D part specs, yaw-then-tilt orientation, and rooms in the level format.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortParts, type PartSpec } from '../../src/sim/parts.ts';
import { angleEntry, partRotation } from '../../src/sim/angles.ts';
import { parseLevel, serializeLevel } from '../../src/levels/level-io.ts';
import type { LevelDef } from '../../src/levels/types.ts';

const plank = (extra: Partial<PartSpec> = {}): PartSpec =>
  ({ id: 1, type: 'static-box', x: 0, y: 0, rot: 0, hw: 400, hh: 15, ...extra }) as PartSpec;

test('3D specs: integer z, yaw and half-depth validate; fractions are refused', () => {
  assert.doesNotThrow(() => sortParts([plank({ z: -250, yaw: 45, hd: 120 } as never)]));
  assert.throws(() => sortParts([plank({ z: 1.5 })]), /non-integer/);
  assert.throws(() => sortParts([plank({ yaw: 0.5 })]), /non-integer/);
  assert.throws(() => sortParts([plank({ hd: 2.5 } as never)]), /non-integer/);
});

/** Hamilton product a * b, quaternions as {x, y, z, w}. */
function mul(
  a: { x: number; y: number; z: number; w: number },
  b: { x: number; y: number; z: number; w: number },
) {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}

test('orientation is yaw about +Y, then tilt about the part Z; yaw 0 is the 2.5D rotation', () => {
  for (const rot of [0, 15, 90, 345]) {
    const e = angleEntry(rot);
    assert.deepEqual(partRotation(0, rot), { x: 0, y: 0, z: e.qz, w: e.qw }, `rot ${rot}`);
  }
  const y = angleEntry(90);
  const r = angleEntry(30);
  const expected = mul({ x: 0, y: y.qz, z: 0, w: y.qw }, { x: 0, y: 0, z: r.qz, w: r.qw });
  const q = partRotation(90, 30);
  for (const k of ['x', 'y', 'z', 'w'] as const)
    assert.ok(Math.abs(q[k] - expected[k]) < 1e-12, `${k}: ${q[k]} vs ${expected[k]}`);
});

const ROOM: LevelDef = {
  id: 'room-io',
  name: 'Room IO',
  space: '3d',
  room: { minX: -2000, maxX: 2000, minZ: -1500, maxZ: 1500, maxY: 2500 },
  focus: [
    { name: 'Whole room', x: 0, y: 400, z: 0, size: 3000 },
    { name: 'Table', x: 0, y: 740, z: 0, size: 1600 },
  ],
  parts: [plank({ z: -300, yaw: 30, hd: 200 } as never)],
  tray: [{ kind: 'ball', count: 2 }],
};

test('rooms round-trip through the level format', () => {
  const text = serializeLevel(ROOM);
  const back = parseLevel(text);
  assert.ok(back.ok, back.ok ? '' : back.errors.join('; '));
  assert.deepEqual(back.level, ROOM);
  assert.equal(serializeLevel(back.level), text);
});

test('bad rooms are refused with readable errors', () => {
  const bad = JSON.parse(serializeLevel(ROOM));
  bad.room.maxX = -3000;
  bad.focus[1].name = '';
  bad.space = '4d';
  const r = parseLevel(bad);
  assert.equal(r.ok, false);
  const errs = r.ok ? '' : r.errors.join('\n');
  assert.match(errs, /room/);
  assert.match(errs, /focus/);
  assert.match(errs, /space/);
});
