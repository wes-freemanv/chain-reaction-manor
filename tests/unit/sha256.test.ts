import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha256HexSync } from '../../tests/browser/sha256.ts';
import { sha256Hex } from '../../src/sim/hash.ts';
import { createPrng } from '../../src/sim/prng.ts';

test('pure-JS SHA-256 matches WebCrypto', async () => {
  assert.equal(
    sha256HexSync(new TextEncoder().encode('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
  const rng = createPrng(1);
  for (const len of [0, 1, 55, 56, 63, 64, 65, 1000, 4099]) {
    const bytes = Uint8Array.from({ length: len }, () => rng.nextU32() & 0xff);
    assert.equal(sha256HexSync(bytes), await sha256Hex(bytes), `length ${len}`);
  }
});
