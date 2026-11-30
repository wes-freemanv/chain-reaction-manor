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
    [{ step: 30, reason: 'timeCap', works: false }],
  );
});

test('works', async () => {
  const bellLevel = (ballX: number): LevelDef => ({
    id: 'bell-test',
    name: 'bell test',
    parts: [
      { ...floor, mat: 'wood' },
      { id: 2, type: 'bell', x: 0, y: 90, rot: 0 },
      { id: 3, type: 'ball', x: ballX, y: 800, rot: 0, r: 40, mat: 'steel' },
    ],
    tray: [],
  });
  // Dropped onto the bell: goalHit once with all = true, runEnded.works = true.
  const hit = await makeGame(bellLevel(0), { armingTicks: 0 });
  hit.game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 4000 && !hit.game.ended; i++) hit.game.tick();
  const goalHits = hit.events.filter((e) => e.name === 'goalHit').map((e) => e.payload);
  assert.equal(goalHits.length, 1);
  const { speed, ...rest } = goalHits[0] as { speed: number };
  assert.deepEqual({ ...rest, step: 0 }, { id: 2, kind: 'bell', step: 0, all: true });
  // Dropped from about 0.6 m above the bell's top: it arrives at roughly 3.4 m/s.
  assert.ok(speed > 2.5 && speed < 4, `strike speed for the ding (${speed})`);
  assert.equal((hit.game.ended as { works: boolean }).works, true);

  // Dropped far away: no goalHit, works = false.
  const miss = await makeGame(bellLevel(1500), { armingTicks: 0 });
  miss.game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 4000 && !miss.game.ended; i++) miss.game.tick();
  assert.equal(miss.events.filter((e) => e.name === 'goalHit').length, 0);
  assert.equal((miss.game.ended as { works: boolean }).works, false);

  // No goals at all: works is false.
  const none = await makeGame(level(61), { armingTicks: 0 });
  none.game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 3000 && !none.game.ended; i++) none.game.tick();
  assert.equal((none.game.ended as { works: boolean }).works, false);
});
