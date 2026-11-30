// Milestone 07: share codes carry a whole device as a short text string.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeShareCode, encodeShareCode } from '../../src/levels/share-code.ts';
import { serializeLevel } from '../../src/levels/level-io.ts';
import { GARAGE_TEST } from '../../src/levels/garage-test.ts';
import { EVERY_TYPE } from '../helpers/levels.ts';
import type { LevelDef } from '../../src/levels/types.ts';

/** A typical device: the Garage bench plus a dozen player parts. */
const DEVICE: LevelDef = {
  id: 'my-machine',
  name: 'My machine',
  parts: [
    ...GARAGE_TEST.parts.map((p, i) => ({ ...p, id: i + 1 })),
    ...Array.from({ length: 12 }, (_, i) => ({
      id: 10 + i,
      type: 'box' as const,
      x: -1200 + i * 120,
      y: 100,
      rot: 0,
      hw: 10,
      hh: 100,
      mat: 'wood' as const,
      density: 160,
    })),
    { id: 30, type: 'chute', x: -2000, y: 1200, rot: 0, mat: 'wood' },
    { id: 31, type: 'bumper', x: 1500, y: 200, rot: 30, mat: 'rubber' },
  ],
  tray: [],
};

test('round trip', async () => {
  for (const level of [GARAGE_TEST, EVERY_TYPE, DEVICE]) {
    const code = await encodeShareCode(level);
    assert.match(code, /^CRM1\.[A-Za-z0-9_-]+$/, 'CRM1. prefix, base64url body');
    const r = await decodeShareCode(code);
    assert.ok(r.ok, r.ok ? '' : r.errors.join('; '));
    assert.equal(serializeLevel(r.level), serializeLevel({ ...level, golden: undefined }));
  }
  const code = await encodeShareCode(DEVICE);
  assert.ok(code.length < 2048, `a typical device's code is under 2 KB (${code.length} chars)`);
  // Whitespace and line breaks from chat apps are tolerated.
  const r = await decodeShareCode(`  ${code.slice(0, 20)}\n${code.slice(20)}  `);
  assert.ok(r.ok);
});

test('bad codes', async () => {
  const refuse = async (code: string, expect: RegExp) => {
    const r = await decodeShareCode(code);
    assert.equal(r.ok, false, code);
    assert.ok(!r.ok && r.errors.some((e) => expect.test(e)), `${expect} in ${!r.ok && r.errors}`);
  };
  await refuse('hello', /share code.*CRM1\./i);
  await refuse('CRM1.!!!*', /share code.*damaged/i);
  await refuse('CRM1.AAAA', /share code.*damaged/i);
  // A well-formed code whose level is invalid (unknown material).
  const bad = await encodeShareCode({
    ...DEVICE,
    parts: [{ id: 1, type: 'ball', x: 0, y: 0, rot: 0, r: 40, mat: 'cheese' as never }],
  });
  await refuse(bad, /unknown material "cheese"/);
});
