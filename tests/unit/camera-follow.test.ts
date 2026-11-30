import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followTarget, type FollowOptions } from '../../src/render/camera-math.ts';

const opts: FollowOptions = {
  minSpeed: 0.05,
  padding: 0.5,
  aspect: 16 / 9,
  bounds: { minX: -3, maxX: 3, minY: -0.5, maxY: 3 },
  minHalfHeight: 0.8,
  maxHalfHeight: 2.5,
};

test('follow target is the speed-weighted centre of moving bodies', () => {
  const t = followTarget(
    [
      { x: 0, y: 1, vx: 1, vy: 0 }, // speed 1
      { x: 3, y: 1, vx: 0, vy: -2 }, // speed 2
      { x: -2, y: 1, vx: 0.01, vy: 0 }, // below minSpeed: ignored
    ],
    opts,
  );
  assert.ok(t);
  assert.ok(Math.abs(t.x - 2) < 1e-9, `x ${t.x}`);
  assert.ok(Math.abs(t.y - 1) < 1e-9);
  assert.ok(t.halfHeight >= opts.minHalfHeight && t.halfHeight <= opts.maxHalfHeight);
});

test('follow holds (null) when nothing moves', () => {
  assert.equal(followTarget([{ x: 0, y: 0, vx: 0, vy: 0.01 }], opts), null);
  assert.equal(followTarget([], opts), null);
});

test('follow target is clamped to the board', () => {
  const t = followTarget([{ x: 10, y: -5, vx: 3, vy: 0 }], opts);
  assert.ok(t);
  assert.ok(t.x <= opts.bounds.maxX && t.y >= opts.bounds.minY);
  assert.equal(t.halfHeight, opts.minHalfHeight, 'a single body zooms in to the minimum');
});
