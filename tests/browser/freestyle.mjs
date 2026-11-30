// Milestone 07 browser test: build a device in Freestyle, save it, reload and load it back,
// share it as a code and paste it into a fresh board, and run it to WORKS!
// Usage: node tests/browser/freestyle.mjs [baseUrl]
import { launchChrome, checker } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const t = checker();
const page = await launchChrome();
const SHOTS = 'output/iterate';

async function clickBoard(x, y) {
  const p = await page.boardToScreen(x, y);
  await page.click(p.x, p.y);
}
async function clickEl(selector) {
  const r = await page.evaluate(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.scrollIntoView({ block: 'nearest' }); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`,
  );
  await page.click(r.x, r.y);
}
async function setValue(selector, value) {
  await page.evaluate(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.value = ${JSON.stringify(String(value))}; el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
}
const text = (sel) =>
  page.evaluate(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
const kinds = (s) => s.parts.map((p) => p.kind);

try {
  await page.goto(`${base}?freestyle`);
  await page.evaluate('localStorage.clear()');
  await page.goto(`${base}?freestyle`);
  let s = await page.state();
  t.eq(s.freestyle?.active, true, 'freestyle mode is on');
  const starter = s.parts.length; // floor and end walls

  // A ball dropped onto a bell.
  await page.key('Digit1');
  await clickBoard(0, 900);
  await clickEl('.tray-card[data-kind="bell"]');
  await clickBoard(0, 400); // bells are fixed: it hangs here (the floor is behind the tray bar)
  s = await page.state();
  const built = s.parts;
  t.eq(kinds(s).slice(starter), ['ball', 'bell'], 'ball and bell placed');

  await setValue('#freestyle-name', 'My machine');
  await clickEl('#freestyle-save');
  t.ok((await text('#freestyle-devices')).includes('My machine'), 'saved device is listed');
  await page.screenshot(`${SHOTS}/m07-freestyle.png`);

  // Reload: the device is still there and loads back.
  await page.goto(`${base}?freestyle`);
  t.eq((await page.state()).parts.length, starter, 'a fresh board after reload');
  await clickEl('#freestyle-devices [data-load="My machine"]');
  s = await page.state();
  t.eq(
    s.parts.map((p) => [p.kind, p.x, p.y]),
    built.map((p) => [p.kind, p.x, p.y]),
    'loaded device has the same parts',
  );

  // Share code: copy, New, paste.
  await clickEl('#freestyle-share');
  let code = '';
  for (let i = 0; i < 30 && !code; i++) {
    code = await page.evaluate('document.querySelector("#freestyle-code").value');
    if (!code) await new Promise((r) => setTimeout(r, 100));
  }
  t.ok(/^CRM1\./.test(code), `share code shown (${code.length} chars)`);
  await clickEl('#freestyle-new');
  t.eq((await page.state()).parts.length, starter, 'New clears the board');
  await setValue('#freestyle-code', code);
  await clickEl('#freestyle-paste');
  for (let i = 0; i < 20 && (await page.state()).parts.length === starter; i++)
    await new Promise((r) => setTimeout(r, 100));
  s = await page.state();
  t.eq(
    s.parts.map((p) => [p.kind, p.x, p.y]),
    built.map((p) => [p.kind, p.x, p.y]),
    'pasted code rebuilds the same device',
  );

  // A bad code is refused with a message, and the board is unchanged.
  await setValue('#freestyle-code', 'CRM1.nope');
  await clickEl('#freestyle-paste');
  await new Promise((r) => setTimeout(r, 300));
  t.ok(/damaged/i.test(await text('#freestyle-status')), 'bad code refused with a message');
  t.eq((await page.state()).parts.length, built.length, 'board unchanged by a bad code');

  // Run it: the ball rings the bell.
  await page.key('Space');
  await page.advance(2500);
  s = await page.state();
  t.eq(s.works, true, 'the device works');
  await page.key('KeyR');
  t.eq((await page.state()).mode, 'build', 'Reset returns to building');
} catch (e) {
  t.failures.push(String(e.stack ?? e));
} finally {
  t.failures.push(...page.errors);
  await page.close();
}
console.log(JSON.stringify({ failures: t.failures }, null, 2));
console.log(t.failures.length ? 'FREESTYLE TEST FAIL' : 'FREESTYLE TEST PASS');
process.exit(t.failures.length ? 1 : 0);
