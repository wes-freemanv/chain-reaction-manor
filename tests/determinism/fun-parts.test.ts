// Milestone 05: bumper, funnel and curved chute behave as advertised. Headless Rapier runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim } from '../../src/sim/sim.ts';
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

test('bumper', () => {
  // Bumper pad (hw 150, hh 20) with its top face at y = 40; ball bottom 0.5 m above it.
  const sim = createSim(R, [
    floor,
    { id: 2, type: 'bumper', x: 0, y: 20, rot: 0, mat: 'rubber' },
    woodBall(3, 0, 40 + 500 + 40),
  ]);
  let bounced = false;
  let peak = 0;
  for (let i = 0; i < 600; i++) {
    sim.step();
    const b = sim.readBodies().find((s) => s.id === 3)!;
    if (!bounced && b.vy > 0) bounced = true;
    if (bounced) {
      peak = Math.max(peak, b.y - 0.04 - 0.04); // ball bottom above the pad face, m
      if (b.vy < 0) break;
    }
  }
  sim.dispose();
  assert.ok(peak > 0.5, `rebounds higher than it fell (${peak} m)`);
  assert.ok(peak < 2.5, `kick is bounded (${peak} m)`);
});

test('funnel', () => {
  // Funnel centred at (0, 600): mouth at y = 750, neck at y = 450.
  for (const dx of [-170, -90, 0, 80, 170]) {
    const sim = createSim(R, [
      floor,
      { id: 2, type: 'funnel', x: 0, y: 600, rot: 0, mat: 'wood' },
      woodBall(3, dx, 900),
    ]);
    let crossedX: number | null = null;
    let prevY = 0.9;
    for (let i = 0; i < 480 && crossedX === null; i++) {
      sim.step();
      const b = sim.readBodies().find((s) => s.id === 3)!;
      if (prevY >= 0.45 && b.y < 0.45) crossedX = b.x;
      prevY = b.y;
    }
    sim.dispose();
    assert.ok(crossedX !== null, `ball dropped at ${dx} mm passes the neck`);
    assert.ok(Math.abs(crossedX!) < 0.06, `ball dropped at ${dx} mm exits at x = ${crossedX} m`);
  }
});

test('chute', () => {
  // Chute bounding box centred at (0, 1000): arc centre (300, 1300), entry (-300, 1300) at the
  // top left, exit (300, 700) at the bottom right heading +x.
  const sim = createSim(R, [
    floor,
    { id: 2, type: 'chute', x: 0, y: 1000, rot: 0, mat: 'wood' },
    woodBall(3, -255, 1500),
  ]);
  let exit: { vx: number; vy: number } | null = null;
  for (let i = 0; i < 600 && !exit; i++) {
    sim.step();
    const b = sim.readBodies().find((s) => s.id === 3)!;
    if (b.x > 0.32) exit = { vx: b.vx, vy: b.vy };
  }
  sim.dispose();
  assert.ok(exit, 'ball leaves the chute at its bottom end');
  assert.ok(exit!.vx > 0.5, `moving right (vx ${exit!.vx})`);
  // within 20° of horizontal: |vy| <= tan(20°) * vx ≈ 0.364 vx
  assert.ok(Math.abs(exit!.vy) <= 0.364 * exit!.vx, `exit angle vx ${exit!.vx} vy ${exit!.vy}`);
});

test('chute keeps the ball fast', () => {
  // Playtest 2026-12-01: "the chute is still too slow". A wood ball released at the mouth
  // rolls 0.6 m down the curve; ideal rolling exit speed is sqrt(10/7 g h) ≈ 2.80 m/s.
  const sim = createSim(R, [
    floor,
    { id: 2, type: 'chute', x: 0, y: 1000, rot: 0, mat: 'wood' },
    woodBall(3, -259, 1300),
  ]);
  let exit: { vx: number; vy: number } | null = null;
  for (let i = 0; i < 360 && !exit; i++) {
    sim.step();
    const b = sim.readBodies().find((s) => s.id === 3)!;
    if (b.x > 0.32) exit = { vx: b.vx, vy: b.vy };
  }
  sim.dispose();
  assert.ok(exit, 'ball leaves the chute');
  const speed = Math.sqrt(exit!.vx * exit!.vx + exit!.vy * exit!.vy);
  assert.ok(speed >= 0.85 * 2.8, `exit speed ${speed} m/s (≥ 85% of the ideal 2.80)`);
  assert.ok(Math.abs(exit!.vy) <= 0.364 * exit!.vx, 'and still leaves within 20° of level');
});
