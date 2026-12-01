// Milestone 09 browser test: the level-select screen, solving level 1, the level-complete
// panel, Next level, saved progress across a reload, and the tray hiding during runs.
// Usage: node tests/browser/levels.mjs [baseUrl]
import { launchChrome, checker } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const t = checker();
const page = await launchChrome();
const SHOTS = 'output/iterate';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const states = (s) => Object.fromEntries(s.levels.map((l) => [l.id, l.state]));
const href = (sel) =>
  page.evaluate(`document.querySelector(${JSON.stringify(sel)})?.getAttribute('href') ?? null`);

try {
  await page.goto(base);
  await page.evaluate('localStorage.clear()');
  await page.goto(base);
  let s = await page.state();
  t.eq(s.screen, 'select', 'the game opens on the level-select screen');
  t.eq(s.levels.length, 6, 'six Garage levels');
  t.eq(s.levels[0].state, 'unlocked', 'level 1 is unlocked');
  t.ok(
    s.levels.slice(1).every((l) => l.state === 'locked'),
    'the rest are locked',
  );
  t.eq(await href('.level-card[data-level="first-bell"]'), null, 'a locked level has no link');
  await page.screenshot(`${SHOTS}/m09-select.png`);

  // Play level 1: one plank bridges the gap.
  const first = await href('.level-card[data-level="bridge-the-gap"]');
  t.ok(first, 'level 1 links to its level');
  await page.goto(new URL(first, base).href);
  s = await page.state();
  t.eq([s.screen, s.level], ['level', 'bridge-the-gap'], 'level 1 opens');
  const p = await page.boardToScreen(-100, 1250);
  await page.key('Digit1');
  await page.click(p.x, p.y);
  await page.key('Escape');
  await page.key('Space');
  await sleep(200);
  t.eq((await page.state()).trayHidden, true, 'tray hides during runs');
  for (let i = 0; i < 40 && !(await page.state()).works; i++) await page.advance(250);
  s = await page.state();
  t.eq(s.works, true, 'level 1 solved');
  t.ok(s.progress.includes('bridge-the-gap'), 'progress saved');
  t.ok(
    await page.evaluate('document.querySelector(".level-complete")?.hidden === false'),
    'level-complete panel shown',
  );
  // Milestone 10 medals: one plank is within the Elegance budget; the seal runs in a worker.
  const medal = (key, attr) =>
    page.evaluate(
      `document.querySelector('.level-complete [data-medal="${key}"]')?.dataset.${attr} ?? null`,
    );
  t.eq(await medal('elegance', 'earned'), 'true', 'Elegance earned with one plank');
  for (let i = 0; i < 100 && (await medal('robust', 'pending')) === 'true'; i++) await sleep(100);
  t.eq(await medal('robust', 'pending'), 'false', 'the Robustness test finished (worker)');
  t.eq(await medal('robust', 'earned'), 'true', 'a solid bridge earns the seal');
  await page.screenshot(`${SHOTS}/m09-complete.png`);
  const next = await href('.level-complete [data-action="next"]');
  t.ok(next, 'Next level link');
  await page.key('KeyR');
  await sleep(200);
  t.eq((await page.state()).trayHidden, false, 'tray returns after Reset');

  // Next level opens level 2.
  await page.goto(new URL(next, base).href);
  t.eq((await page.state()).level, 'first-bell', 'Next level opens level 2');

  // The select screen shows the progress and medals, and keeps them across a reload.
  for (let i = 0; i < 2; i++) {
    await page.goto(base);
    s = await page.state();
    t.eq(
      [states(s)['bridge-the-gap'], states(s)['first-bell'], states(s)['domino-effect']],
      ['solved', 'unlocked', 'locked'],
      i ? 'progress survives a reload' : 'level 1 solved, level 2 unlocked',
    );
    const m = s.levels.find((l) => l.id === 'bridge-the-gap').medals;
    t.eq([m.elegance, m.robust], [true, true], 'level 1 card keeps its medals');
  }
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  t.failures.push(...page.errors);
  await page.close();
}
console.log(JSON.stringify({ failures: t.failures }, null, 2));
console.log(t.failures.length ? 'LEVELS TEST FAIL' : 'LEVELS TEST PASS');
process.exit(t.failures.length ? 1 : 0);
