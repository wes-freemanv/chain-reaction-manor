import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, MATERIAL_IDS, pairFriction, pairRestitution } from '../../src/sim/materials.ts';

test('material table is complete', () => {
  assert.deepEqual([...MATERIAL_IDS].sort(), [
    'celluloid',
    'felt',
    'golf',
    'ice',
    'rubber',
    'steel',
    'wood',
  ]);
  for (const id of MATERIAL_IDS) {
    const m = MATERIALS[id];
    for (const k of [
      'density',
      'friction',
      'restitution',
      'rolling',
      'linearDamping',
      'airDrag',
    ] as const) {
      assert.ok(Number.isFinite(m[k]) && m[k] >= 0, `${id}.${k} is a non-negative number`);
    }
    assert.ok(m.label.length > 0, `${id} has a label`);
  }
});

test('like-on-like friction and bounce hit their targets', () => {
  for (const id of MATERIAL_IDS) {
    const m = MATERIALS[id];
    assert.ok(Math.abs(pairFriction(id, id) - m.selfFriction) < 1e-3, `${id} friction`);
    assert.ok(Math.abs(pairRestitution(id, id) - m.selfRestitution) < 1e-3, `${id} bounce`);
  }
});

test('mixed pairs land between the two materials', () => {
  const f = pairFriction('ice', 'rubber');
  assert.ok(f > MATERIALS.ice.selfFriction && f < MATERIALS.rubber.selfFriction);
  const e = pairRestitution('felt', 'rubber');
  assert.ok(e > MATERIALS.felt.selfRestitution && e < MATERIALS.rubber.selfRestitution);
});
