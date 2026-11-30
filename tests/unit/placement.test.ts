import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  snapPosition,
  rotateBy,
  partsOverlap,
  pointInPart,
  inBoardBounds,
} from '../../src/sim/placement.ts';
import type { PartSpec } from '../../src/sim/parts.ts';
import { makeGame, placeAt, SPOTS } from '../helpers/game.ts';

const ball = (id: number, x: number, y: number, r = 60): PartSpec => ({
  id,
  type: 'ball',
  x,
  y,
  rot: 0,
  r,
});
const box = (id: number, x: number, y: number, rot: number, hw = 100, hh = 10): PartSpec => ({
  id,
  type: 'box',
  x,
  y,
  rot,
  hw,
  hh,
});

test('grid snap and bypass', () => {
  assert.deepEqual(snapPosition(1234.6, 49.9, true), { x: 1200, y: 0 });
  assert.deepEqual(snapPosition(1234.6, 49.9, false), { x: 1235, y: 50 });
  assert.deepEqual(snapPosition(-50, -149, true), { x: 0, y: -100 });
  const p = snapPosition(-0.2, -0.4, false);
  assert.ok(Object.is(p.x, 0) && Object.is(p.y, 0), 'never produces -0');
});

test('rotation steps wrap', () => {
  assert.equal(rotateBy(345, 15), 0);
  assert.equal(rotateBy(0, -1), 359);
  assert.equal(rotateBy(10, 15), 25);
  assert.equal(rotateBy(0, -15), 345);
  assert.throws(() => rotateBy(0, 0.5));
});

test('overlap geometry', () => {
  // circle / circle: touching is allowed, sub-tolerance contact is allowed, real overlap is not
  assert.equal(partsOverlap(ball(1, 0, 0), ball(2, 120, 0)), false);
  assert.equal(partsOverlap(ball(1, 0, 0), ball(2, 119.5, 0)), false);
  assert.equal(partsOverlap(ball(1, 0, 0), ball(2, 100, 0)), true);
  // box / box: flat plank above another clears; rotated 45° it reaches down and overlaps
  assert.equal(partsOverlap(box(1, 0, 0, 0), box(2, 0, 60, 0)), false);
  assert.equal(partsOverlap(box(1, 0, 0, 0), box(2, 0, 60, 45)), true);
  // circle / box
  assert.equal(partsOverlap(box(1, 0, 0, 0), ball(2, 0, 75)), false);
  assert.equal(partsOverlap(box(1, 0, 0, 0), ball(2, 0, 60)), true);
  assert.equal(partsOverlap(box(1, 0, 0, 90), ball(2, 0, 75)), true, 'rotated box is tall');
  // hit testing and bounds
  assert.equal(pointInPart(box(1, 0, 0, 90), 0, 90), true);
  assert.equal(pointInPart(box(1, 0, 0, 0), 0, 90), false);
  assert.equal(inBoardBounds(ball(1, 0, 500)), true);
  assert.equal(inBoardBounds(ball(1, 9000, 500)), false);
});

test('overlap rejected', async () => {
  const { game } = await makeGame();
  assert.equal(placeAt(game, 0, SPOTS.ballOnLedge.x, SPOTS.ballOnLedge.y), true);
  const before = structuredClone(game.build.parts);
  // A block centred on the ball overlaps it: refused, part list unchanged.
  assert.equal(placeAt(game, 2, SPOTS.ballOnLedge.x, SPOTS.ballOnLedge.y), false);
  assert.deepEqual(game.build.parts, before);
});
