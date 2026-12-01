// Milestone 05: bell and cup goals fire deterministically, once, and only when earned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim, type Sim } from '../../src/sim/sim.ts';
import type { PartSpec } from '../../src/sim/parts.ts';

const R = await initRapier();
const floor: PartSpec = {
  id: 1,
  type: 'static-box',
  x: 0,
  y: -50,
  rot: 0,
  hw: 20000,
  hh: 50,
  mat: 'wood',
};
const woodBall = (id: number, x: number, y: number): PartSpec => ({
  id,
  type: 'ball',
  x,
  y,
  rot: 0,
  r: 40,
  mat: 'wood',
});

function collectHits(sim: Sim, steps: number) {
  const hits: { id: number; kind: string; step: number; speed: number }[] = [];
  for (let i = 0; i < steps; i++) {
    sim.step();
    hits.push(...sim.takeGoalHits());
  }
  return hits;
}

test('bell', () => {
  // Bell (hw 60, hh 90) standing on the floor at x = 0.
  const bell: PartSpec = { id: 2, type: 'bell', x: 0, y: 90, rot: 0 };
  // Struck: a ball rolling in at 1.5 m/s.
  const struck = createSim(R, [floor, bell, woodBall(3, -600, 40)]);
  struck.setLinvel(3, 1.5, 0);
  const hits = collectHits(struck, 360);
  struck.dispose();
  assert.deepEqual(
    hits.map((h) => [h.id, h.kind]),
    [[2, 'bell']],
    'rings exactly once',
  );

  // Set down against it at rest: never rings.
  const resting = createSim(R, [floor, bell, woodBall(3, -100, 40)]);
  assert.deepEqual(collectHits(resting, 360), []);
  resting.dispose();
});

test('bell reports how hard it was struck', () => {
  // The ding's volume follows the strike (user request 2026-11-30): a harder hit reports a
  // higher arrival speed. Rolling resistance slows the ball a little before it arrives.
  const bell: PartSpec = { id: 2, type: 'bell', x: 0, y: 90, rot: 0 };
  const strike = (v: number) => {
    const sim = createSim(R, [floor, bell, woodBall(3, -300, 40)]);
    sim.setLinvel(3, v, 0);
    const hits = collectHits(sim, 360);
    sim.dispose();
    assert.equal(hits.length, 1, `rings once at ${v} m/s`);
    return hits[0].speed;
  };
  const soft = strike(0.8);
  const hard = strike(2.5);
  assert.ok(soft > 0.35 && soft <= 0.8, `soft strike speed ${soft}`);
  assert.ok(hard > 1.5 && hard <= 2.5, `hard strike speed ${hard}`);
  assert.ok(hard > soft * 2, 'a harder hit reports a higher speed');
});

test('cup', () => {
  // Cup on the floor: bottom at y = 0..20, walls to y = 160, inner width 160 (|x| < 80).
  const cup: PartSpec = { id: 2, type: 'cup', x: 0, y: 80, rot: 0 };
  const sim = createSim(R, [floor, cup, woodBall(3, 0, 600)]);
  const hits: { step: number }[] = [];
  let landed = -1;
  for (let i = 0; i < 600; i++) {
    sim.step();
    const b = sim.readBodies().find((s) => s.id === 3)!;
    if (landed < 0 && b.y < 0.1) landed = sim.stepCount;
    hits.push(...sim.takeGoalHits());
  }
  sim.dispose();
  assert.equal(hits.length, 1, 'fires once');
  assert.ok(
    hits[0].step >= landed + 60,
    `fires after 0.5 s of rest (landed ${landed}, hit ${hits[0].step})`,
  );

  // A ball resting just outside the cup never fires it.
  const outside = createSim(R, [floor, cup, woodBall(3, 200, 40)]);
  assert.deepEqual(collectHits(outside, 300), []);
  outside.dispose();
});

test('the bell reacts to every strike', () => {
  // Playtest 2026-12-01: "the 2nd wooden ball ... rolls into the bell, but the bell does not
  // react." The goal counts once, but every strike rings: a second ball, a gentle roll, and a
  // ball knocked into the bell by another all ring it. A ball resting against it never does.
  const bell: PartSpec = { id: 2, type: 'bell', x: 0, y: 90, rot: 0 };
  const strikes = (parts: PartSpec[], setup: (s: Sim) => void) => {
    const sim = createSim(R, [floor, bell, ...parts]);
    setup(sim);
    const out = { strikes: 0, goals: 0 };
    for (let i = 0; i < 600; i++) {
      sim.step();
      out.strikes += sim.takeBellStrikes().length;
      out.goals += sim.takeGoalHits().length;
    }
    sim.dispose();
    return out;
  };
  const two = strikes([woodBall(3, -400, 40), woodBall(4, -2400, 40)], (s) => {
    s.setLinvel(3, 1, 0, -25);
    s.setLinvel(4, 1, 0, -25);
  });
  assert.ok(two.strikes >= 2, `both balls ring it (${two.strikes} strikes)`);
  assert.equal(two.goals, 1, 'the goal still counts once');

  const gentle = strikes([woodBall(3, -300, 40)], (s) => s.setLinvel(3, 0.25, 0, -6.25));
  assert.ok(gentle.strikes >= 1, 'a gentle roll at 0.25 m/s rings it');

  const knock = strikes([woodBall(3, -100, 40), woodBall(4, -800, 40)], (s) =>
    s.setLinvel(4, 1.5, 0, -37.5),
  );
  assert.ok(knock.strikes >= 1, 'a ball knocked into the bell by another rings it');

  const resting = strikes([woodBall(3, -100, 40)], () => {});
  assert.equal(resting.strikes, 0, 'a ball resting against it never rings it');
});
