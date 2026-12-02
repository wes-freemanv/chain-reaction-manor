// Milestone 11: the run recording and its controls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTimeline } from '../../src/game/timeline.ts';
import { makeGame, placeAt, SPOTS } from '../helpers/game.ts';
import type { BodyState } from '../../src/sim/sim.ts';

const body = (id: number, x: number): BodyState => ({
  id,
  type: 'ball',
  dynamic: true,
  x,
  y: 1,
  z: 0,
  qx: 0,
  qy: 0,
  qz: 0.1,
  qw: 0.99,
  vx: 2,
  vy: -1,
  vz: 0,
});

test('records frames exactly', () => {
  const tl = createTimeline([body(1, 0), body(2, 5)]);
  tl.push([body(1, 0.5), body(2, 5.25)]);
  tl.push([body(1, 1), body(2, 5.5)]);
  assert.equal(tl.length, 3);
  assert.equal(tl.frame(1)[0].x, Math.fround(0.5));
  assert.equal(tl.frame(2)[1].x, Math.fround(5.5));
  assert.deepEqual(
    tl.frame(0).map((b) => [b.id, b.type, b.dynamic]),
    [
      [1, 'ball', true],
      [2, 'ball', true],
    ],
  );
});

test('controls', async () => {
  const { game } = await makeGame(undefined, { armingTicks: 0 });
  placeAt(game, 0, SPOTS.ballOnLedge.x, SPOTS.ballOnLedge.y);
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 300; i++) game.tick();
  assert.equal(game.frontier, 300);
  assert.equal(game.playhead, 300);
  // Stepping back pauses and moves exactly one step.
  assert.equal(game.dispatch({ type: 'scrub', steps: -1 }), true);
  assert.equal(game.mode.kind === 'run' && game.mode.sub, 'paused');
  assert.equal(game.playhead, 299);
  game.dispatch({ type: 'scrub', steps: 1 });
  assert.equal(game.playhead, 300);
  // Clamped to [0, frontier].
  game.dispatch({ type: 'scrubTo', step: 99999 });
  assert.equal(game.playhead, 300);
  game.dispatch({ type: 'scrubTo', step: -5 });
  assert.equal(game.playhead, 0);
  // Slow motion toggles a ¼ play speed.
  assert.equal(game.playSpeed, 1);
  game.dispatch({ type: 'slowmo' });
  assert.equal(game.playSpeed, 0.25);
  game.dispatch({ type: 'slowmo' });
  assert.equal(game.playSpeed, 1);
  // Scrubbing is a run-only action.
  game.dispatch({ type: 'reset' });
  assert.equal(game.dispatch({ type: 'scrub', steps: -1 }), false);
});
