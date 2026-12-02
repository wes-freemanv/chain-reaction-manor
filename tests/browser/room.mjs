// Milestone 12 browser test: a 3D room seen from above. Focus areas, a ramp turned and tilted
// on the table, a ball dropped onto it, Run (it rolls in depth), the scrubber, Reset.
// Usage: node tests/browser/room.mjs [baseUrl]
import { launchChrome, checker } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const t = checker();
const page = await launchChrome();
const SHOTS = 'output/iterate';

async function clickRoom(x, y, z) {
  const p = await page.boardToScreen(x, y, z);
  await page.click(p.x, p.y);
}

try {
  await page.goto(`${base}?level=room-test`);
  let s = await page.state();
  t.eq(s.space, '3d', 'room-test is a 3D level');
  t.eq(s.camera.mode, 'manual', 'build camera');
  t.eq(s.focus.current, 'Whole room', 'starts on the whole room');
  await page.screenshot(`${SHOTS}/m12-room-overview.png`);
  await page.key('KeyF');
  t.eq((await page.state()).focus.current, 'Table', 'F moves to the next focus area');
  await page.advance(1500); // camera eases to the table

  // A plank turned 90° (it runs front to back) and tilted 5° down toward the back wall.
  await page.key('Digit2');
  for (let i = 0; i < 6; i++) await page.key('KeyQ');
  await page.key('KeyC');
  s = await page.state();
  t.eq([s.holding?.yaw, s.holding?.rot], [90, 355], 'turned 90° and tilted 5°');
  await clickRoom(0, 740, 0);
  await page.key('Escape');

  // A ball dropped onto the plank's high (front) end lands on the plank, above the table.
  await page.key('Digit1');
  await clickRoom(0, 740, 250);
  await page.key('Escape');
  s = await page.state();
  const ball = s.parts.find((p) => p.kind === 'ball');
  t.ok(ball && ball.y > 790, `ball rests on the ramp (y ${ball?.y})`);
  t.ok(ball && Math.abs(ball.z - 250) <= 10, `ball at the front (z ${ball?.z})`);
  await page.screenshot(`${SHOTS}/m12-built.png`);

  await page.key('Space');
  await page.advance(2000);
  s = await page.state();
  const body = s.bodies.find((b) => b.id === ball?.id);
  t.ok(body && body.z < 0, `the ball rolled toward the back (z ${body?.z})`);
  t.ok(
    await page.evaluate('document.querySelector(".scrubber")?.hidden === false'),
    'the scrubber shows in rooms',
  );
  await page.screenshot(`${SHOTS}/m12-run.png`);
  await page.key('Space');
  await page.key('Comma');
  t.eq((await page.state()).timeline.paused, true, 'paused and stepped back');

  await page.key('KeyR');
  s = await page.state();
  t.eq(s.mode, 'build', 'Reset returns to build');
  const back = s.parts.find((p) => p.id === ball?.id);
  t.eq([back?.x, back?.y, back?.z], [ball?.x, ball?.y, ball?.z], 'the ball is back where it was');
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  t.failures.push(...page.errors);
  await page.close();
}
console.log(JSON.stringify({ failures: t.failures }, null, 2));
console.log(t.failures.length ? 'ROOM TEST FAIL' : 'ROOM TEST PASS');
process.exit(t.failures.length ? 1 : 0);
