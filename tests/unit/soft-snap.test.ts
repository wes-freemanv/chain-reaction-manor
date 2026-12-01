// Milestone 03: the magnetic gamepad cursor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SNAP_RADIUS_MM, softSnap } from '../../src/input/soft-snap.ts';

const len = (x: number, y: number) => Math.sqrt(x * x + y * y);

test('magnet pull bounded', () => {
  const point = { x: 100, y: 0 };
  // Moving near an attach point: pulled toward it, beyond plain stick motion.
  const near = softSnap({ x: 0, y: 0 }, { x: 20, y: 0 }, [point]);
  assert.ok(near.x > 20, `pulled toward the point (${near.x})`);
  // Never more pull than the stick's own displacement.
  for (const d of [1, 5, 20, 40]) {
    const r = softSnap({ x: 0, y: 30 }, { x: d, y: 0 }, [point]);
    const pull = len(r.x - d, r.y - 30);
    assert.ok(pull <= d + 1e-9, `pull ${pull} ≤ stick ${d}`);
  }
  // Outside the radius: no pull.
  const far = softSnap({ x: 0, y: 0 }, { x: 10, y: 0 }, [{ x: 10 + SNAP_RADIUS_MM + 50, y: 0 }]);
  assert.deepEqual(far, { x: 10, y: 0 });
  // A resting stick is never dragged by the magnet.
  assert.deepEqual(softSnap({ x: 90, y: 0 }, { x: 0, y: 0 }, [point]), { x: 90, y: 0 });
  // The nearest point wins.
  const two = softSnap({ x: 0, y: 0 }, { x: 10, y: 0 }, [
    { x: 60, y: 0 },
    { x: -40, y: 0 },
  ]);
  assert.ok(two.x > 10, 'pulled toward the nearer point');
});
