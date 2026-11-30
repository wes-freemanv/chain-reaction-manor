import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from '../helpers/game.ts';
import type { LevelDef } from '../../src/levels/types.ts';

const floor = { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50 } as const;
const level = (ballY: number): LevelDef => ({
  id: 'test',
  name: 'test',
  parts: [floor, { id: 2, type: 'ball', x: 0, y: ballY, rot: 0, r: 60 }],
  tray: [],
});

test('runEnded fires once', async () => {
  // Settled: a ball dropped 1 mm onto the floor goes to sleep.
  const { game, events } = await makeGame(level(61), { armingTicks: 0 });
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 3000; i++) game.tick();
  const ended = events.filter((e) => e.name === 'runEnded');
  assert.equal(ended.length, 1);
  const { reason, step } = ended[0].payload as { reason: string; step: number };
  assert.equal(reason, 'settled');
  assert.equal(game.sim?.stepCount, step, 'stepping stops at runEnded');

  // Time cap: a ball dropped from 2 m cannot settle in 30 steps.
  const capped = await makeGame(level(2000), { armingTicks: 0, runCapSteps: 30 });
  capped.game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 200; i++) capped.game.tick();
  const cappedEnded = capped.events.filter((e) => e.name === 'runEnded');
  assert.deepEqual(
    cappedEnded.map((e) => e.payload),
    [{ step: 30, reason: 'timeCap' }],
  );
});
