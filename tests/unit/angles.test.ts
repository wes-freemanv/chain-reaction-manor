import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANGLE_TABLE } from '../../src/sim/angle-table.ts';
import { angleEntry, wrapDeg } from '../../src/sim/angles.ts';

test('angle table is exact and normalized', () => {
  assert.equal(ANGLE_TABLE.length, 360);
  for (let deg = 0; deg < 360; deg++) {
    const { sin, cos, qz, qw } = angleEntry(deg);
    assert.ok(Math.abs(qz * qz + qw * qw - 1) < 1e-12, `quaternion ${deg} normalized`);
    assert.ok(Math.abs(sin * sin + cos * cos - 1) < 1e-12, `sin/cos ${deg} normalized`);
    // The table was generated with trig; it must agree with it to the last bit or two.
    const rad = (deg * Math.PI) / 180;
    assert.ok(Math.abs(sin - Math.sin(rad)) < 1e-15, `sin ${deg}`);
    assert.ok(Math.abs(qz - Math.sin(rad / 2)) < 1e-15, `qz ${deg}`);
  }
  assert.deepEqual(angleEntry(0), { sin: 0, cos: 1, qz: 0, qw: 1 });
  assert.deepEqual([angleEntry(90).sin, angleEntry(90).cos], [1, 0]);
  assert.deepEqual([angleEntry(180).sin, angleEntry(180).cos, angleEntry(180).qz], [0, -1, 1]);
  assert.deepEqual([angleEntry(270).sin, angleEntry(270).cos], [-1, 0]);
});

test('wrapDeg wraps integer degrees into [0, 360)', () => {
  assert.equal(wrapDeg(0), 0);
  assert.equal(wrapDeg(360), 0);
  assert.equal(wrapDeg(-15), 345);
  assert.equal(wrapDeg(725), 5);
  assert.throws(() => wrapDeg(1.5), /integer/);
});
