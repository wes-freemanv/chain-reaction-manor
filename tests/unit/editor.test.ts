// Milestone 06: the dev level builder (editor) on top of the headless Game / BuildState.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from '../helpers/game.ts';
import { editorLevel, exportLevel, kindOf, loadLevel } from '../../src/game/editor.ts';
import { PART_KINDS, type PartKind } from '../../src/sim/catalog.ts';
import { GARAGE_TEST } from '../../src/levels/garage-test.ts';
import { MATERIAL_LAB } from '../../src/levels/material-lab.ts';
import { EVERY_TYPE } from '../helpers/levels.ts';
import type { LevelDef } from '../../src/levels/types.ts';

/** The level with parts renumbered 1..n in ID order (what export produces). */
const renumbered = (l: LevelDef): LevelDef => ({
  id: l.id,
  name: l.name,
  parts: [...l.parts].sort((a, b) => a.id - b.id).map((p, i) => ({ ...p, id: i + 1 })),
  tray: l.tray,
});

test('load and export round trip', async () => {
  for (const kind of Object.keys(PART_KINDS) as PartKind[]) {
    const def = PART_KINDS[kind];
    assert.equal(kindOf(def.make(1, 0, 0, 0, def.materials[0])), kind, `kindOf(${kind})`);
  }
  assert.equal(kindOf({ id: 1, type: 'static-box', x: 0, y: 0, rot: 0, hw: 1234, hh: 7 }), 'plank');

  for (const level of [GARAGE_TEST, MATERIAL_LAB, EVERY_TYPE]) {
    const { game } = await makeGame(editorLevel());
    loadLevel(game.build, level);
    assert.equal(game.build.parts.length, level.parts.length);
    const out = exportLevel(game.build, { id: level.id, name: level.name, tray: level.tray });
    assert.deepEqual(out, renumbered(level), level.id);
  }
});

test('resize', async () => {
  const { game } = await makeGame(editorLevel());
  const b = game.build;
  loadLevel(b, {
    id: 't',
    name: 't',
    parts: [
      { id: 1, type: 'static-box', x: 0, y: 500, rot: 0, hw: 400, hh: 15, mat: 'wood' },
      { id: 2, type: 'static-box', x: 410, y: 500, rot: 0, hw: 10, hh: 300, mat: 'wood' }, // touches the plank's right end
      { id: 3, type: 'ball', x: -1000, y: 100, rot: 0, r: 40, mat: 'wood' },
    ],
    tray: [],
  });
  const [plank, wall, ball] = b.parts.map((p) => p.spec.id);
  b.selection = plank;
  assert.equal(game.dispatch({ type: 'resize', axis: 'h', dir: 1 }), true);
  assert.equal((b.parts[0].spec as { hh: number }).hh, 20);
  assert.equal(game.dispatch({ type: 'resize', axis: 'w', dir: 1 }), false, 'would hit the wall');
  assert.equal(game.dispatch({ type: 'resize', axis: 'w', dir: -1 }), true);
  assert.equal((b.parts[0].spec as { hw: number }).hw, 395);
  b.selection = wall;
  for (let i = 0; i < 5; i++) game.dispatch({ type: 'resize', axis: 'w', dir: -1 });
  assert.equal((b.parts[1].spec as { hw: number }).hw, 5, 'minimum half-size 5 mm');
  b.selection = ball;
  assert.equal(
    game.dispatch({ type: 'resize', axis: 'w', dir: 1 }),
    false,
    'loose parts keep size',
  );

  // Outside the editor, resize does nothing.
  const play = await makeGame(GARAGE_TEST);
  play.game.dispatch({ type: 'pick', slot: 1 });
  play.game.dispatch({ type: 'cursorMove', x: 500, y: 800 });
  play.game.dispatch({ type: 'place' });
  assert.equal(play.game.dispatch({ type: 'resize', axis: 'w', dir: 1 }), false);
});

test('editor goals count', async () => {
  const { game, events } = await makeGame(editorLevel(), { armingTicks: 0 });
  loadLevel(game.build, {
    id: 't',
    name: 't',
    parts: [
      { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50, mat: 'wood' },
      { id: 2, type: 'bell', x: 0, y: 90, rot: 0, mat: 'steel' },
      { id: 3, type: 'ball', x: 0, y: 800, rot: 0, r: 40, mat: 'steel' },
    ],
    tray: [],
  });
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 4000 && !game.ended; i++) game.tick();
  assert.equal(events.filter((e) => e.name === 'goalHit').length, 1);
  assert.equal(game.ended?.works, true);
});
