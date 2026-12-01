// Milestone 06 browser test: author a level in the editor, Save it to src/levels/, then play
// it at ?level=<id>. Needs the dev server (the save endpoint is a dev-only Vite plugin).
// Usage: node tests/browser/editor.mjs [baseUrl]
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { launchChrome, checker } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const t = checker();
const page = await launchChrome();
const ID = 'e2e-editor-level';
const FILE = new URL(`../../src/levels/${ID}.level.json`, import.meta.url);
const SHOTS = 'output/iterate';

async function clickBoard(x, y) {
  const p = await page.boardToScreen(x, y);
  await page.click(p.x, p.y);
}
/** Real mouse click on the element matched by `selector`. */
async function clickEl(selector) {
  const r = await page.evaluate(
    `(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`,
  );
  await page.click(r.x, r.y);
}
/** Sets an input's value as if typed (fires input + change). */
async function setValue(selector, value) {
  await page.evaluate(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.value = ${JSON.stringify(String(value))}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); })()`,
  );
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  rmSync(FILE, { force: true });
  await page.goto(`${base}?editor`);
  let s = await page.state();
  t.eq(s.editor?.active, true, 'editor mode is on');
  t.ok(
    await page.evaluate('document.querySelectorAll(".tray-card").length >= 11'),
    'editor tray offers every part kind, goals included',
  );

  // Typing in the id field must not trigger game keys.
  await clickEl('#editor-level-id');
  await page.key('Digit1');
  t.eq((await page.state()).holding, null, 'keys typed into the panel are not game actions');
  await setValue('#editor-level-id', ID);
  await setValue('#editor-level-name', 'E2E editor level');
  await clickBoard(0, 1500); // focus back on the board

  // Floor-ish plank, a ball above it, and a bell goal.
  await page.key('Digit2');
  await clickBoard(0, 300);
  await page.key('BracketRight'); // editor resize: wider
  await page.key('Digit1');
  await clickBoard(0, 800);
  await clickEl('.tray-card[data-kind="bell"]');
  await clickBoard(600, 400);
  s = await page.state();
  // A blank level starts with a floor and two end walls (three planks).
  t.eq(
    s.parts.map((p) => p.kind),
    ['plank', 'plank', 'plank', 'plank', 'ball', 'bell'],
    'starter floor and walls, then plank, ball and bell placed',
  );
  t.eq(s.parts[3].hw, 405, '] widened the plank by 10 mm');

  // Tray: 3 balls for the player.
  await setValue('#editor-tray-count-ball', 3);
  await page.screenshot(`${SHOTS}/m06-editor.png`);

  // Test-run from the editor, then Save.
  await page.key('Space');
  await page.advance(1500);
  t.eq((await page.state()).mode, 'run', 'editor test-run runs');
  await page.key('KeyR');
  await clickEl('#editor-save');
  for (let i = 0; i < 50 && !existsSync(FILE); i++) await sleep(100);
  t.ok(
    existsSync(FILE),
    `Save wrote the level file into src/levels/ (status: ${await page.evaluate('document.querySelector("#editor-status")?.textContent ?? "page reloading"')})`,
  );
  const saved = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null;
  t.eq(saved?.id, ID, 'saved id');
  t.eq(
    saved?.parts.map((p) => p.type),
    ['static-box', 'static-box', 'static-box', 'static-box', 'ball', 'bell'],
    'saved parts, in order',
  );
  t.eq(saved?.parts.map((p) => p.id).join(), '1,2,3,4,5,6', 'parts renumbered 1..n');
  t.eq(saved?.tray.find((s) => s.kind === 'ball')?.count, 3, 'saved tray count');

  // Play it.
  await sleep(500); // let Vite pick up the new file
  await page.goto(`${base}?level=${ID}`);
  s = await page.state();
  t.eq(s.level, ID, 'the saved level loads by id');
  t.eq(s.levelParts, 6, 'with its six parts');
  t.eq(s.tray.find((x) => x.kind === 'ball')?.count, 3, 'and its tray');
  await page.key('Space');
  await page.advance(2000);
  await page.key('KeyR');
  t.eq((await page.state()).mode, 'build', 'Run → Reset works on the saved level');
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  t.failures.push(...page.errors);
  await page.close();
  rmSync(FILE, { force: true });
}
console.log(JSON.stringify({ failures: t.failures }, null, 2));
console.log(t.failures.length ? 'EDITOR TEST FAIL' : 'EDITOR TEST PASS');
process.exit(t.failures.length ? 1 : 0);
