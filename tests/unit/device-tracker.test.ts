// Milestone 03: prompts follow the last device the player actually used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDeviceTracker } from '../../src/input/device-tracker.ts';

test('hot-swap', () => {
  const t = createDeviceTracker();
  assert.equal(t.device, 'kbm', 'starts on mouse and keyboard');
  assert.equal(t.note('pad', false), false, 'stick noise does not switch');
  assert.equal(t.device, 'kbm');
  assert.equal(t.note('pad', true), true, 'a real pad input switches');
  assert.equal(t.device, 'pad');
  assert.equal(t.note('pad', true), false, 'no change, no switch event');
  assert.equal(t.note('kbm', true), true, 'mouse movement switches back');
  assert.equal(t.device, 'kbm');
});
