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
  // 10 mm grid (playtest 2026-11-30: "positioning isn't small enough"; was 100 mm).
  assert.deepEqual(snapPosition(1234.6, 49.9, true), { x: 1230, y: 50 });
  assert.deepEqual(snapPosition(1234.6, 49.9, false), { x: 1235, y: 50 });
  assert.deepEqual(snapPosition(-54, -149, true), { x: -50, y: -150 });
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
  // A block centred on the ball (where surface snap settled it) overlaps it: refused, part
  // list unchanged.
  const ball = game.build.parts[0].spec;
  assert.equal(placeAt(game, 2, ball.x, ball.y), false);
  assert.deepEqual(game.build.parts, before);
});

test('compound shapes', () => {
  // Funnel: a V with a 440 mm mouth, 120 mm neck, 300 mm tall, centred on its origin.
  const funnel: PartSpec = { id: 1, type: 'funnel', x: 0, y: 0, rot: 0 };
  assert.equal(partsOverlap(ball(2, 0, 50, 40), funnel), false, 'ball inside the V is free');
  assert.equal(partsOverlap(ball(2, -140, 0, 40), funnel), true, 'ball on the left wall overlaps');
  assert.equal(pointInPart(funnel, 140, 0), true, 'right wall is hittable');
  assert.equal(pointInPart(funnel, 0, 0), false, 'the gap is not');

  // Chute: quarter circle (r 600) whose bounding box is centred on the origin; arc centre is
  // at local (300, 300), entry at the top left, exit at the bottom right.
  const chute: PartSpec = { id: 3, type: 'chute', x: 0, y: 0, rot: 0 };
  assert.equal(partsOverlap(ball(4, 0, 0, 40), chute), false, 'ball inside the curve is free');
  assert.equal(partsOverlap(ball(4, -124, -124, 40), chute), true, 'ball on the curve overlaps');

  // Rotating the funnel 90° moves its walls with it.
  const turned: PartSpec = { ...funnel, rot: 90 };
  assert.equal(partsOverlap(ball(2, 0, -140, 40), turned), true);
  assert.equal(partsOverlap(ball(2, -140, 0, 40), turned), false);
});
