// Milestone 02 browser test: the Build -> Run -> Reset loop with real mouse and keyboard
// events through CDP, plus tray counts. Dev server must be running.
// Usage: node tests/browser/build-run-reset.mjs [baseUrl]
import { launchChrome, checker } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const t = checker();
const page = await launchChrome();
const SHOTS = 'output/iterate';

/** Move to board (x, y) mm, press and release the left button. */
async function clickBoard(x, y) {
  const p = await page.boardToScreen(x, y);
  await page.click(p.x, p.y);
}
/** Wait until the camera has finished easing (e.g. back to the build view after Reset). */
async function cameraSettled() {
  let prev = null;
  for (let i = 0; i < 100; i++) {
    const c = (await page.state()).camera;
    if (
      c.mode === 'manual' &&
      prev &&
      Math.abs(c.x - prev.x) < 1e-3 &&
      Math.abs(c.halfHeight - prev.halfHeight) < 1e-3
    )
      return;
    prev = c;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('camera never settled');
}
const trayOf = (s) => Object.fromEntries(s.tray.map((slot) => [slot.kind, slot.count]));

try {
  await page.goto(`${base}?level=garage-test`);
  let s = await page.state();
  t.eq(s.mode, 'build', 'starts in build');
  t.eq(
    trayOf(s),
    {
      ball: 2,
      plank: 3,
      box: 4,
      domino: 6,
      'golf-ball': 2,
      'ping-pong-ball': 2,
      bumper: 2,
      funnel: 1,
      chute: 1,
    },
    'initial tray (04 added domino, golf, ping-pong; 05 added bumper, funnel, chute)',
  );
  const traySlots = await page.evaluate('document.querySelectorAll(".tray-card").length');
  t.eq(traySlots, 9, 'tray bar shows one card per slot');

  // Pick a ball (key 1) and place it on the ledge.
  await page.key('Digit1');
  t.eq((await page.state()).holding?.kind, 'ball', 'key 1 picks the ball');
  await clickBoard(-1300, 1100);
  s = await page.state();
  t.eq(s.parts.length, 1, 'ball placed');
  t.eq(s.holding?.kind, 'ball', 'the ball stays in hand (sticky placement, milestone 08)');
  t.eq(trayOf(s).ball, 1, 'ball count decremented');

  // Pick a plank (key 2), rotate it twice with Q, place it, then Esc to empty the hand.
  await page.key('Digit2');
  t.eq((await page.state()).holding?.kind, 'plank', 'picking another slot switches');
  await page.key('KeyQ');
  await page.key('KeyQ');
  await clickBoard(-900, 500);
  await page.key('Escape');
  s = await page.state();
  t.eq(s.holding, null, 'Esc empties the hand');
  const plank = s.parts.find((p) => p.kind === 'plank');
  t.ok(plank, 'plank placed');
  t.eq(plank?.rot, 30, 'Q twice rotates the plank to 30°');
  await page.screenshot(`${SHOTS}/m02-built.png`);

  // Run, let it play, reset: the part list must come back exactly.
  const before = s.parts;
  await page.key('Space');
  t.eq((await page.state()).mode, 'run', 'Space starts the run');
  await page.advance(3000);
  s = await page.state();
  t.ok(s.simStep > 0, `sim stepped (simStep ${s.simStep})`);
  await page.screenshot(`${SHOTS}/m02-running.png`);
  await page.key('KeyR');
  s = await page.state();
  t.eq(s.mode, 'build', 'R returns to build');
  t.eq(s.parts, before, 'every part is back exactly where it was built');
  await cameraSettled();
  t.eq((await page.state()).camera.mode, 'manual', 'camera eased back to the build view');

  // Tray counts: place the last ball, picking an empty slot is refused, delete gives it back.
  await page.key('Digit1');
  await clickBoard(1000, 800);
  s = await page.state();
  t.eq(trayOf(s).ball, 0, 'second ball placed, count 0');
  await page.key('Digit1');
  s = await page.state();
  t.eq(s.holding, null, 'picking an empty slot is refused');
  t.ok(
    await page.evaluate('document.querySelector(".tray-card.empty") !== null'),
    'empty slot is greyed out',
  );
  await page.key('Delete'); // the last placed ball is still selected
  s = await page.state();
  t.eq(trayOf(s).ball, 1, 'delete returns the ball to the tray');
  t.eq(s.parts.length, 2, 'two parts remain');
  await page.screenshot(`${SHOTS}/m02-after-delete.png`);

  // Milestone 04 material swap: Tab cycles the held ball wood -> steel -> rubber, and the
  // material survives Run -> Reset.
  await page.key('Digit1');
  t.eq((await page.state()).holding?.mat, 'wood', 'a picked ball starts wood');
  await page.key('Tab');
  await page.key('Tab');
  t.eq((await page.state()).holding?.mat, 'rubber', 'Tab twice makes it rubber');
  t.ok(
    await page.evaluate(
      'document.querySelector(".tray-card.active .tray-mat").textContent.startsWith("Rubber")',
    ),
    'tray card shows the material',
  );
  await clickBoard(1000, 1600);
  s = await page.state();
  const rubber = s.parts.find((p) => p.mat === 'rubber');
  t.ok(rubber, 'rubber ball placed');
  const beforeRun = s.parts;
  await page.key('Space');
  await page.advance(2000);
  await page.screenshot(`${SHOTS}/m04-rubber-bounce.png`);
  await page.key('KeyR');
  t.eq((await page.state()).parts, beforeRun, 'materials survive Run -> Reset');

  // Playtest 2026-11-30: a domino clicked a little above the floor settles onto it and stays
  // standing when the run starts (it used to drop and fall over).
  await cameraSettled();
  // Milestone 08 sticky placement: pick dominoes once, click five times.
  await page.key('Digit4');
  for (const x of [-2400, -2280, -2160, -2040, -1920]) await clickBoard(x, 160);
  s = await page.state();
  t.eq(s.parts.filter((p) => p.kind === 'domino').length, 5, 'five clicks place five dominoes');
  t.eq(s.holding?.kind, 'domino', 'still holding a domino (one left in the tray)');
  await page.key('Escape');
  const domino = s.parts.find((p) => p.kind === 'domino' && p.x === -1920);
  t.ok(domino && domino.y >= 100 && domino.y <= 101, `domino rests on the floor (y ${domino?.y})`);
  await page.key('Space');
  await page.advance(1500);
  s = await page.state();
  const standing = s.bodies.find((b) => b.id === domino?.id);
  t.ok(standing && Math.abs(standing.y - 100) < 3, `domino stays standing (y ${standing?.y})`);
  t.ok(standing && Math.abs(standing.x - -1920) < 3, `domino did not move (x ${standing?.x})`);
  await page.key('KeyR');

  // Milestone 05 goals: a ball dropped onto the bell rings it and shows WORKS!
  t.eq(
    s.goals.map((g) => g.kind),
    ['bell'],
    'garage-test has a bell goal',
  );
  await cameraSettled(); // the previous Reset eases the camera back; click once it stops
  await page.key('Digit5'); // golf ball: both tray balls are already placed by now
  await clickBoard(2750, 700);
  t.ok(
    (await page.state()).parts.some((p) => p.kind === 'golf-ball'),
    'golf ball placed above the bell',
  );
  await page.key('Space');
  await page.advance(2500);
  s = await page.state();
  t.eq(s.goals[0].fired, true, 'the bell fired');
  t.eq(s.works, true, 'works after every goal fired');
  const sfx = await page.evaluate('JSON.stringify(window.sfx_log?.() ?? null)');
  const dings = (JSON.parse(sfx) ?? []).filter((e) => e.name === 'bell');
  // Every strike dings (playtest 2026-12-01): a bouncing golf ball may ring it more than once.
  t.ok(dings.length >= 1, `the bell dinged (${dings.length}×)`);
  t.ok(
    dings[0]?.gain > 0 && dings[0]?.gain <= 1,
    `ding volume follows the strike (${dings[0]?.gain})`,
  );
  t.ok(
    await page.evaluate('document.querySelector(".hud-works")?.hidden === false'),
    'WORKS! banner shown',
  );
  await page.screenshot(`${SHOTS}/m05-works.png`);
  await page.key('KeyR');
  t.ok(
    await page.evaluate('document.querySelector(".hud-works")?.hidden === true'),
    'banner hidden after Reset',
  );

  // Milestone 08 director camera: a run on material-lab uses several angles, never rapid cuts.
  await page.goto(`${base}?level=material-lab`);
  for (const [x, y] of [
    [-2500, 2400],
    [-2500, 1650],
    [-2500, 900],
  ]) {
    await page.key('Digit1');
    await clickBoard(x, y);
  }
  await page.key('Escape');
  await page.key('Space');
  const angles = new Set();
  const shots = new Set();
  for (let i = 0; i < 40; i++) {
    await page.advance(250);
    const c = (await page.state()).camera;
    angles.add(c.angle);
    shots.add(c.shot);
  }
  const cam = (await page.state()).camera;
  t.ok(angles.size >= 2, `several camera angles (${[...angles]})`);
  t.ok(cam.cuts >= 1, `the director cut at least once (${cam.cuts})`);
  for (let i = 1; i < cam.cutTimes.length; i++)
    t.ok(cam.cutTimes[i] - cam.cutTimes[i - 1] >= 0.8 - 1e-6, `cuts ${cam.cutTimes} are spaced`);
  await page.screenshot(`${SHOTS}/m08-director.png`);
  await page.key('KeyR');
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  t.failures.push(...page.errors);
  await page.close();
}
console.log(JSON.stringify({ failures: t.failures }, null, 2));
console.log(t.failures.length ? 'BROWSER TEST FAIL' : 'BROWSER TEST PASS');
process.exit(t.failures.length ? 1 : 0);
