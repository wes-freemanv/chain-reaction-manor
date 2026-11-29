// Boot smoke test over the Chrome DevTools Protocol. No npm dependencies.
// Usage: CHROME_PATH=/path/to/chrome node scripts/smoke-boot.mjs [url]
// Fails (exit 1) on any console error, uncaught exception, or missing test hooks.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:5173/';
const chrome = process.env.CHROME_PATH;
if (!chrome) {
  console.error('Set CHROME_PATH to a Chrome / chrome-headless-shell binary.');
  process.exit(2);
}

const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'crm-smoke-'));
const proc = spawn(chrome, [
  '--headless', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function targetWs() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('Chrome did not expose a debug target');
}

const errors = [];
let ws;
try {
  ws = new WebSocket(await targetWs());
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(msg.params.type)) {
      errors.push('console.error: ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push('exception: ' + (d.exception?.description ?? d.text));
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push('log: ' + msg.params.entry.text);
    }
  };
  const send = (method, params = {}) => new Promise((r) => {
    const mid = ++id;
    pending.set(mid, r);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.result.exceptionDetails) throw new Error(res.result.exceptionDetails.exception?.description);
    return res.result.result.value;
  };

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Page.navigate', { url });

  let hooked = false;
  for (let i = 0; i < 50 && !hooked; i++) {
    await sleep(200);
    hooked = await evaluate('typeof window.render_game_to_text === "function"');
  }
  if (!hooked) errors.push('render_game_to_text() never appeared (boot did not finish)');

  const report = { url };
  if (hooked) {
    report.before = JSON.parse(await evaluate('window.render_game_to_text()'));
    await evaluate('window.advanceTime(1000)');
    report.after = JSON.parse(await evaluate('window.render_game_to_text()'));
    report.canvas = await evaluate(`(() => { const c = document.querySelector('canvas');
      return c ? { w: c.width, h: c.height, webgl2: !!c.getContext('webgl2') } : null; })()`);
    if (!report.canvas) errors.push('no <canvas> in the page');
    if (report.after.simStep - report.before.simStep < 120) errors.push('advanceTime(1000) did not step 120 sim steps');
  }

  await sleep(300);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  mkdirSync('output/iterate', { recursive: true });
  writeFileSync('output/iterate/boot.png', Buffer.from(shot.result.data, 'base64'));
  report.screenshot = 'output/iterate/boot.png';
  report.errors = errors;
  console.log(JSON.stringify(report, null, 2));
} catch (e) {
  errors.push(String(e));
  console.error(e);
} finally {
  ws?.close();
  proc.kill();
  await sleep(200);
  rmSync(profile, { recursive: true, force: true });
}
process.exit(errors.length ? 1 : 0);
