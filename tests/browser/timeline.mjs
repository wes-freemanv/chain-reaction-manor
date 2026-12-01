// Milestone 11 browser test: pause, drag the scrubber, step with "." and slow motion with T,
// then resume to the frontier.
// Usage: node tests/browser/timeline.mjs [baseUrl]
import { launchChrome, checker } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const t = checker();
const page = await launchChrome();
const SHOTS = 'output/iterate';
const tl = async () => (await page.state()).timeline;

async function clickBoard(x, y) {
  const p = await page.boardToScreen(x, y);
  await page.click(p.x, p.y);
}

try {
  await page.goto(`${base}?level=garage-test`);
  await page.key('Digit1');
  await clickBoard(-1300, 1100);
  await page.key('Digit2');
  await page.key('KeyE');
  await clickBoard(-900, 500);
  await page.key('Escape');
  await page.key('Space');
  await page.advance(2000);
  let s = await tl();
  t.ok(s.frontier >= 200, `recorded ${s.frontier} steps`);
  t.eq(s.playhead, s.frontier, 'playing at the frontier');
  t.ok(
    await page.evaluate('document.querySelector(".scrubber")?.hidden === false'),
    'the scrubber shows during runs',
  );

  // Pause and drag the scrubber to about half way.
  await page.key('Space');
  t.eq((await tl()).paused, true, 'Space pauses');
  const bar = await page.evaluate(
    `(() => { const b = document.querySelector('.scrubber-track').getBoundingClientRect(); return { x: b.x, y: b.y + b.height / 2, w: b.width }; })()`,
  );
  const frontier = (await tl()).frontier;
  await page.mouseMove(bar.x + bar.w * 0.5, bar.y);
  await page.mouseDown(bar.x + bar.w * 0.5, bar.y);
  await page.mouseMove(bar.x + bar.w * 0.25, bar.y);
  await page.mouseUp(bar.x + bar.w * 0.25, bar.y);
  s = await tl();
  t.ok(
    Math.abs(s.playhead - frontier * 0.25) <= frontier * 0.05,
    `dragged to ~25% (${s.playhead} of ${frontier})`,
  );
  await page.screenshot(`${SHOTS}/m11-scrubbed.png`);

  // "." steps one sim step forward, "," one back.
  const at = s.playhead;
  await page.key('Period');
  t.eq((await tl()).playhead, at + 1, '"." steps forward one step');
  await page.key('Comma');
  t.eq((await tl()).playhead, at, '"," steps back one step');

  // Slow motion: one second plays a quarter second of the run.
  await page.key('KeyT');
  t.eq((await tl()).slow, true, 'T turns slow motion on');
  await page.key('Space');
  // Real frames keep playing between CDP calls, so measure from just before advancing; full
  // speed would be 120 steps.
  const from = (await tl()).playhead;
  await page.advance(1000);
  s = await tl();
  t.ok(Math.abs(s.playhead - from - 30) <= 4, `¼ speed: ${s.playhead - from} steps in 1 s`);
  await page.key('KeyT');
  t.eq((await tl()).slow, false, 'T turns it off');

  // Resume to the frontier and beyond.
  await page.advance(3000);
  s = await tl();
  t.ok(s.playhead === s.frontier && s.frontier > frontier, 'resumed past the old frontier');
  await page.key('KeyR');
  t.ok(
    await page.evaluate('document.querySelector(".scrubber")?.hidden === true'),
    'the scrubber hides on Reset',
  );
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  t.failures.push(...page.errors);
  await page.close();
}
console.log(JSON.stringify({ failures: t.failures }, null, 2));
console.log(t.failures.length ? 'TIMELINE TEST FAIL' : 'TIMELINE TEST PASS');
process.exit(t.failures.length ? 1 : 0);
