// Milestone 03 browser test: build, run and reset the milestone 02 machine with a gamepad
// only, through a fake navigator.getGamepads() installed before the game boots. Also checks
// device-following prompts and a disconnect in the middle of a drag.
// Usage: node tests/browser/gamepad-build.mjs [baseUrl]
import { launchChrome, checker } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const t = checker();
const page = await launchChrome();
const SHOTS = 'output/iterate';
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, BACK: 8, START: 9, LEFT: 14, RIGHT: 15 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FAKE_PAD = `(() => {
  const pad = { connected: true, id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)',
    buttons: Array(17).fill(0), axes: [0, 0, 0, 0] };
  window.__pad = pad;
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () =>
    pad.connected ? [{ id: pad.id, index: 0, connected: true, mapping: 'standard',
      timestamp: performance.now(), axes: pad.axes.slice(),
      buttons: pad.buttons.map((v) => ({ pressed: v > 0.5, touched: v > 0, value: v })) }] : [] });
})();`;

const setPad = (patch) => page.evaluate(`Object.assign(window.__pad, ${JSON.stringify(patch)})`);
/** Press and release a button, a few frames each. */
async function tap(button) {
  const buttons = Array(17).fill(0);
  buttons[button] = 1;
  await setPad({ buttons });
  await sleep(120);
  await setPad({ buttons: Array(17).fill(0) });
  await sleep(120);
}
/** Steer the cursor with the left stick until it is within `tol` mm of (x, y). */
async function steer(x, y, tol = 40) {
  for (let i = 0; i < 300; i++) {
    const c = (await page.state()).cursor;
    const dx = x - c.x;
    const dy = y - c.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= tol) break;
    const k = Math.min(1, 0.25 + d / 800); // slow down near the target
    await setPad({ axes: [(dx / d) * k, (-dy / d) * k, 0, 0] }); // stick up = -y
    await sleep(30);
  }
  await setPad({ axes: [0, 0, 0, 0] });
  await sleep(80);
}

try {
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_PAD });
  await page.goto(`${base}?level=garage-test`);
  let s = await page.state();
  t.eq(s.activeDevice, 'kbm', 'starts on mouse and keyboard');

  // Ball: D-pad right picks tray slot 0, steer onto the ledge, A places.
  await tap(B.RIGHT);
  s = await page.state();
  t.eq(s.holding?.kind, 'ball', 'D-pad right picks the ball');
  t.eq(s.activeDevice, 'pad', 'prompts switch to the gamepad');
  t.ok(
    /Ⓐ/.test(await page.evaluate('document.querySelector(".hud-hint").textContent')),
    'pad glyphs in the HUD',
  );
  await steer(-1300, 1150);
  await tap(B.A);
  s = await page.state();
  t.eq(s.parts.length, 1, 'ball placed with A');

  // Plank: the ball stays in hand (sticky placement, milestone 08), so one D-pad right
  // reaches slot 1. LB twice rotates +30°, A places, B empties the hand.
  t.eq((await page.state()).holding?.kind, 'ball', 'the ball stays in hand after placing');
  await tap(B.RIGHT);
  t.eq((await page.state()).holding?.kind, 'plank', 'D-pad cycles to the plank');
  await steer(-900, 500);
  await tap(B.LB);
  await tap(B.LB);
  await tap(B.A);
  await tap(B.B);
  s = await page.state();
  t.eq(s.holding, null, 'B empties the hand');
  const plank = s.parts.find((p) => p.kind === 'plank');
  t.ok(plank, 'plank placed');
  t.eq(plank?.rot, 30, 'LB twice rotates the plank to 30°');
  await page.screenshot(`${SHOTS}/m03-gamepad-built.png`);

  // Start runs, Back resets, the part list round-trips exactly.
  const before = s.parts;
  await tap(B.START);
  t.eq((await page.state()).mode, 'run', 'Start runs');
  await page.advance(2000);
  await tap(B.BACK);
  s = await page.state();
  t.eq(s.mode, 'build', 'Back resets');
  t.eq(s.parts, before, 'every part back where it was built');

  // Mouse movement switches the prompts back.
  await page.mouseMove(300, 300);
  await sleep(100);
  t.eq((await page.state()).activeDevice, 'kbm', 'mouse movement switches prompts back');
  t.ok(
    !/Ⓐ/.test(await page.evaluate('document.querySelector(".hud-hint").textContent')),
    'keyboard hints again',
  );

  // Disconnect mid-drag: the drag is cancelled and the plank stays where it was.
  await steer(plank.x, plank.y, 15);
  await setPad({ buttons: Object.assign(Array(17).fill(0), { [B.A]: 1 }) });
  await sleep(150);
  t.eq((await page.state()).holding?.mode, 'move', 'A grabs the plank');
  await setPad({ axes: [0.8, 0, 0, 0] });
  await sleep(200);
  await setPad({ connected: false });
  await sleep(200);
  s = await page.state();
  t.eq(s.holding, null, 'disconnect cancels the drag');
  t.eq(s.parts, before, 'the plank sprang back');
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  t.failures.push(...page.errors);
  await page.close();
}
console.log(JSON.stringify({ failures: t.failures }, null, 2));
console.log(t.failures.length ? 'GAMEPAD TEST FAIL' : 'GAMEPAD TEST PASS');
process.exit(t.failures.length ? 1 : 0);
