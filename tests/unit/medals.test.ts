// Milestone 10: part costs, Elegance, and medal targets in the level format.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCost, evaluateMedals, partCost } from '../../src/game/medals.ts';
import { parseLevel, serializeLevel } from '../../src/levels/level-io.ts';
import { EVERY_TYPE } from '../helpers/levels.ts';

test('costs and Elegance', () => {
  assert.deepEqual(
    [
      'domino',
      'box',
      'plank',
      'golf-ball',
      'ping-pong-ball',
      'ball',
      'funnel',
      'bumper',
      'chute',
    ].map((k) => partCost(k as never)),
    [1, 1, 2, 2, 2, 3, 3, 4, 4],
  );
  assert.equal(buildCost([{ kind: 'plank' }, { kind: 'plank' }, { kind: 'bumper' }]), 8);
  const targets = { elegance: 4, spectacle: 20 };
  assert.deepEqual(evaluateMedals({ works: true, cost: 4, spectacle: 25, targets }), {
    works: true,
    elegance: true,
    spectacle: true,
  });
  assert.deepEqual(evaluateMedals({ works: true, cost: 5, spectacle: 19, targets }), {
    works: true,
    elegance: false,
    spectacle: false,
  });
  assert.deepEqual(
    evaluateMedals({ works: false, cost: 1, spectacle: 99, targets }),
    { works: false, elegance: false, spectacle: false },
    'no medals without Works',
  );
  assert.deepEqual(
    evaluateMedals({ works: true, cost: 0, spectacle: 0 }),
    {
      works: true,
      elegance: false,
      spectacle: false,
    },
    'levels without targets award Works only',
  );
});

test('medal targets in the level format', () => {
  const level = { ...EVERY_TYPE, medals: { elegance: 6, spectacle: 30 } };
  const r = parseLevel(serializeLevel(level));
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.level.medals, { elegance: 6, spectacle: 30 });
  const bad = parseLevel(serializeLevel({ ...level, medals: { elegance: -1, spectacle: 1.5 } }));
  assert.equal(bad.ok, false);
  assert.ok(!bad.ok && bad.errors.some((e) => /medals/.test(e)));
});
