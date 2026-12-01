// Boot smoke test: the game boots with no console errors and exposes its test hooks, and the
// milestone 01 fixture level still reproduces its golden hash after Run -> Reset -> Run.
// Usage: node scripts/smoke-boot.mjs [baseUrl]   (dev server must be running)
import { readFileSync } from 'node:fs';
import { launchChrome, checker } from '../tests/browser/cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const golden = JSON.parse(
  readFileSync(new URL('../tests/golden/domino-run.json', import.meta.url), 'utf8'),
);
const t = checker();
const report = {};
const page = await launchChrome();
try {
  // 1. The game opens on the level-select screen (milestone 09); a level boots and renders.
  await page.goto(base);
  const select = await page.state();
  t.eq(select.screen, 'select', 'the default route is the level-select screen');
  await page.goto(`${base}?level=garage-test`);
  const boot = await page.state();
  report.boot = { mode: boot.mode, level: boot.level };
  t.eq(boot.mode, 'build', 'default level boots in build mode');
  const canvas = await page.evaluate(`(() => { const c = document.querySelector('canvas');
    return c ? { w: c.width, h: c.height, webgl2: !!c.getContext('webgl2') } : null; })()`);
  t.ok(canvas, 'a <canvas> exists');
  await page.screenshot('output/iterate/boot.png');

  // 2. Fixture level: Run -> hash 1200 == golden, Reset, Run again -> same.
  await page.goto(`${base}?level=domino-run`);
  report.fixtureRuns = [];
  for (let run = 0; run < 2; run++) {
    await page.key('Space');
    await page.advance(11000); // arming + 1200 steps with margin
    let hash;
    for (let i = 0; i < 50 && !hash; i++) {
      hash = (await page.state()).hashes['1200'];
      if (!hash) await new Promise((r) => setTimeout(r, 100));
    }
    report.fixtureRuns.push(hash);
    t.eq(hash, golden.hashes['1200'], `fixture run ${run}: step-1200 hash`);
    await page.key('KeyR');
    t.eq((await page.state()).mode, 'build', `fixture run ${run}: R returns to build`);
  }
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  report.errors = [...page.errors];
  await page.close();
}
const failures = [...t.failures, ...report.errors];
console.log(JSON.stringify({ ...report, failures }, null, 2));
console.log(failures.length ? 'SMOKE FAIL' : 'SMOKE PASS');
process.exit(failures.length ? 1 : 0);
