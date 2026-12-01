// Authored levels stay solvable (milestone 06). Each level file gets: no parts → no Works,
// and a known player solution → Works. Physics tuning that breaks a level fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLevel } from '../../src/levels/level-io.ts';
import { makeGame } from '../helpers/game.ts';
import type { PartSpec } from '../../src/sim/parts.ts';
import type { PartKind } from '../../src/sim/catalog.ts';
import { kindOf } from '../../src/game/editor.ts';
import { GARAGE_ORDER } from '../../src/levels/garage.ts';
import { buildCost, evaluateMedals } from '../../src/game/medals.ts';
import { readdirSync } from 'node:fs';

async function works(file: string, solution: PartSpec[]): Promise<boolean> {
  return worksWith(
    file,
    solution.map((spec) => ({ kind: kindOf(spec), spec })),
  );
}

async function worksWith(
  file: string,
  solution: { kind: PartKind; spec: PartSpec }[],
): Promise<boolean> {
  const r = parseLevel(readFileSync(new URL(`../../src/levels/${file}`, import.meta.url), 'utf8'));
  assert.ok(r.ok, r.ok ? '' : r.errors.join('; '));
  const { game } = await makeGame(r.level, { armingTicks: 0 });
  for (const { kind, spec } of solution) game.build.loadPart(kind, spec);
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 8000 && !game.ended; i++) game.tick();
  return game.ended?.works ?? false;
}

const plank = (id: number, x: number, y: number, rot: number): PartSpec => ({
  id,
  type: 'static-box',
  x,
  y,
  rot,
  hw: 400,
  hh: 15,
  mat: 'wood',
});

test('first-bell: unsolved bare, solved by two planks', async () => {
  assert.equal(await works('first-bell.level.json', []), false, 'nothing placed: no Works');
  assert.equal(
    await works('first-bell.level.json', [
      plank(1000, -1650, 1300, 355),
      plank(1001, -850, 1220, 355),
    ]),
    true,
    'two shallow planks carry the ball over the wall to the bell',
  );
});

const at = (id: number, type: string, x: number, y: number, rot = 0, extra = {}) =>
  ({ id, type, x, y, rot, mat: 'wood', ...extra }) as PartSpec;
const dominoAt = (id: number, x: number, y: number) =>
  at(id, 'box', x, y, 0, { hw: 10, hh: 100, density: 160 });

/** A known solution for every Garage level (milestone 09), built from that level's tray. */
const SOLUTIONS: Record<string, PartSpec[]> = {
  'bridge-the-gap': [plank(1000, -100, 1250, 0)],
  'first-bell': [plank(1000, -1650, 1300, 355), plank(1001, -850, 1220, 355)],
  // The cheapest known: 8 dominoes (the Elegance budget).
  'domino-effect': [
    ...[-280, -110, 60].map((x, i) => dominoAt(1000 + i, x, 100)),
    ...[265, 435, 605, 775, 945].map((x, i) => dominoAt(1010 + i, x, 160)),
  ],
  'into-the-cup': [plank(1000, -1500, 1100, 345), at(1001, 'funnel', -200, 400)],
  'spring-board': [at(1000, 'bumper', -1500, 120, 350, { mat: 'rubber' })],
  'chain-reaction': [
    at(1000, 'chute', -1550, 420),
    plank(1001, 2500, 900, 15),
    at(1002, 'funnel', 1700, 350),
  ],
};

test('garage levels', async () => {
  const files = readdirSync(new URL('../../src/levels/', import.meta.url));
  assert.ok(GARAGE_ORDER.length >= 6, 'six Garage levels');
  for (const id of GARAGE_ORDER) {
    assert.ok(files.includes(`${id}.level.json`), `${id}.level.json exists`);
    assert.equal(await works(`${id}.level.json`, []), false, `${id}: nothing placed → no Works`);
    const solution = SOLUTIONS[id];
    assert.ok(solution, `${id} has a known solution`);
    assert.equal(
      await works(`${id}.level.json`, solution),
      true,
      `${id}: the known solution works`,
    );
  }
});

/** A showy machine per level that reaches its Spectacle threshold (milestone 10). */
const SHOWY: Record<string, PartSpec[]> = {
  'bridge-the-gap': [plank(1000, -100, 1250, 355)],
  'first-bell': [plank(1000, -1600, 1300, 0), plank(1001, -800, 1000, 0)],
  'domino-effect': [
    ...[-260, -130, 0, 130].map((x, i) => dominoAt(1000 + i, x, 100)),
    ...[265, 390, 520, 650, 780, 910].map((x, i) => dominoAt(1010 + i, x, 160)),
  ],
  'into-the-cup': [plank(1000, -1500, 900, 350), at(1001, 'funnel', -200, 550)],
  'spring-board': [at(1000, 'bumper', -1300, 220, 350, { mat: 'rubber' })],
  'chain-reaction': [
    ...SOLUTIONS['chain-reaction'],
    ...[100, 160, 220, 280].map((x, i) => dominoAt(1010 + i, x, 100)),
  ],
};

/** Runs a level with a solution; returns Works, the player's cost and the Spectacle score. */
async function scoreRun(id: string, solution: PartSpec[]) {
  const r = parseLevel(
    readFileSync(new URL(`../../src/levels/${id}.level.json`, import.meta.url), 'utf8'),
  );
  assert.ok(r.ok);
  const { game } = await makeGame(r.level, { armingTicks: 0 });
  for (const spec of solution) game.build.loadPart(kindOf(spec), spec);
  const cost = buildCost(game.build.parts);
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 8000 && !game.ended; i++) game.tick();
  return {
    medals: evaluateMedals({
      works: game.ended?.works ?? false,
      cost,
      spectacle: game.sim!.spectacle().score,
      targets: r.level.medals,
    }),
    cost,
    spectacle: game.sim!.spectacle().score,
    targets: r.level.medals,
  };
}

test('garage medals', async () => {
  for (const id of GARAGE_ORDER) {
    const cheap = await scoreRun(id, SOLUTIONS[id]);
    assert.ok(cheap.targets, `${id} has medal targets`);
    assert.equal(
      cheap.medals.elegance,
      true,
      `${id}: the cheapest known solution earns Elegance (cost ${cheap.cost} / ${cheap.targets?.elegance})`,
    );
    const showy = await scoreRun(id, SHOWY[id]);
    assert.equal(showy.medals.works, true, `${id}: the showy machine works`);
    assert.equal(
      showy.medals.spectacle,
      true,
      `${id}: the showy machine earns Spectacle (${showy.spectacle} / ${showy.targets?.spectacle})`,
    );
  }
});
