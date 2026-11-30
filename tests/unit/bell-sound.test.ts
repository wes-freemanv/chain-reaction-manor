// The bell's ding gets louder the harder the bell is struck (user request 2026-11-30).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bellDing, BELL_LOUD_MPS } from '../../src/audio/bell.ts';
import { BELL_STRIKE_SPEED_MPS } from '../../src/sim/constants.ts';

test('a harder strike gives a louder ding', () => {
  const quiet = bellDing(BELL_STRIKE_SPEED_MPS).gain;
  const mid = bellDing(1).gain;
  const loud = bellDing(BELL_LOUD_MPS).gain;
  assert.ok(quiet >= 0.15, `the softest ringing strike is still audible (${quiet})`);
  assert.ok(quiet < mid && mid < loud, `gain rises with speed (${quiet}, ${mid}, ${loud})`);
  assert.equal(loud, 1, 'full volume at BELL_LOUD_MPS');
  assert.equal(bellDing(BELL_LOUD_MPS * 3).gain, 1, 'never louder than full volume');
});

test('a harder strike rings a little longer and brighter', () => {
  const soft = bellDing(BELL_STRIKE_SPEED_MPS);
  const hard = bellDing(BELL_LOUD_MPS);
  assert.ok(hard.decaySeconds > soft.decaySeconds, 'rings longer');
  assert.ok(hard.brightness > soft.brightness, 'more upper partials');
  assert.ok(soft.decaySeconds >= 1 && hard.decaySeconds <= 3, 'rings for about 1-3 s');
});

test('the ding is a brass bell: a strike tone with inharmonic partials', () => {
  const { partials } = bellDing(1);
  assert.ok(partials.length >= 4, 'several partials');
  const base = partials[0].freq;
  assert.ok(base > 400 && base < 2000, `small bell pitch (${base} Hz)`);
  const ratios = partials.map((p) => p.freq / base);
  assert.ok(
    ratios.some((r) => Math.abs(r - Math.round(r)) > 0.1),
    'at least one partial is not a whole-number harmonic',
  );
});
