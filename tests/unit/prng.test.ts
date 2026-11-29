import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPrng } from '../../src/sim/prng.ts';

// Expected values come from an independent Python sfc32 implementation (see milestone 01 notes),
// so this test checks the algorithm, not just self-consistency.
test('sfc32 is reproducible', () => {
  const a = createPrng(42);
  assert.deepEqual(
    [a.nextU32(), a.nextU32(), a.nextU32(), a.nextU32(), a.nextU32()],
    [243844027, 1635885721, 4069979654, 1207748689, 3460655253],
  );

  const b1 = createPrng(7);
  const b2 = createPrng(7);
  const s1 = Array.from({ length: 100 }, () => b1.nextU32());
  const s2 = Array.from({ length: 100 }, () => b2.nextU32());
  assert.deepEqual(s1, s2, 'same seed -> same sequence');

  const c = createPrng(43);
  assert.deepEqual([c.nextU32(), c.nextU32()], [4062489307, 1917325542], 'different seed differs');
});

test('nextFloat is in [0, 1) and derived exactly from nextU32', () => {
  const a = createPrng(42);
  const b = createPrng(42);
  for (let i = 0; i < 1000; i++) {
    const f = a.nextFloat();
    assert.ok(f >= 0 && f < 1);
    assert.equal(f, b.nextU32() / 4294967296);
  }
});
