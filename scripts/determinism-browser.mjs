// Cross-browser determinism check: runs the domino-run fixture in a real browser engine and
// compares its checkpoint hashes to tests/golden/domino-run.json. No npm dependencies.
//
// Usage (dev server must be running):
//   node scripts/determinism-browser.mjs --browser chromium   (CHROME_PATH or default path)
//   node scripts/determinism-browser.mjs --browser firefox    (FIREFOX_PATH or default path)
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const browser = args[args.indexOf('--browser') + 1];
const url = process.env.DEV_URL ?? 'http://localhost:5173/tests/browser/determinism.html';
const DEFAULT_PATHS = {
  chromium: join(
    homedir(),
    '.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell',
  ),
  firefox: join(homedir(), '.cache/firefox-release/firefox/firefox'),
};
if (!DEFAULT_PATHS[browser]) {
  console.error('Usage: --browser chromium|firefox');
  process.exit(2);
}
const binary =
  (browser === 'chromium' ? process.env.CHROME_PATH : process.env.FIREFOX_PATH) ??
  DEFAULT_PATHS[browser];

const PROFILE_ROOT = join(homedir(), '.cache/crm-browser-profiles');
mkdirSync(PROFILE_ROOT, { recursive: true });
const tabletopGolden = JSON.parse(
  readFileSync(new URL('../tests/golden/tabletop.json', import.meta.url), 'utf8'),
);
const golden = JSON.parse(
  readFileSync(new URL('../tests/golden/domino-run.json', import.meta.url), 'utf8'),
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 500);
// Browser profiles live on disk, not in /tmp (RAM-backed tmpfs on some machines).
const profile = mkdtempSync(join(PROFILE_ROOT, `det-${browser}-`));

/** Minimal JSON-RPC-over-WebSocket client shared by CDP and BiDi. */
async function connect(wsUrl, onEvent) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error(`cannot connect to ${wsUrl}`));
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method) onEvent(msg);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      if (process.env.DEBUG) console.error(`[${(performance.now() / 1000) | 0}s] -> ${method}`);
      pending.set(mid, (msg) =>
        msg.error
          ? reject(new Error(`${method}: ${JSON.stringify(msg.error)} ${msg.message ?? ''}`))
          : resolve(msg.result),
      );
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  return { ws, send };
}

const errors = [];
const EXPR =
  '(async () => { for (let i = 0; i < 100 && !window.runDeterminism; i++) await new Promise((r) => setTimeout(r, 100)); return JSON.stringify(await window.runDeterminism()); })()';

async function runChromium() {
  const proc = spawn(
    binary,
    [
      '--headless',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      // Chrome refuses to start as root without this (e.g. cloud containers).
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  try {
    let wsUrl;
    for (let i = 0; i < 300 && !wsUrl; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
      } catch {
        // not listening yet
      }
      if (!wsUrl) await sleep(200);
    }
    if (!wsUrl) throw new Error('Chromium did not expose a debug target');
    const { ws, send } = await connect(wsUrl, (msg) => {
      if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error')
        errors.push('console.error');
    });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.navigate', { url });
    for (let i = 0; i < 100; i++) {
      const r = await send('Runtime.evaluate', {
        expression: 'location.href + " " + document.readyState',
        returnByValue: true,
      }).catch(() => null);
      if (r?.result.value === `${url} complete`) break;
      await sleep(100);
    }
    const res = await send('Runtime.evaluate', {
      expression: EXPR,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description);
    const ua = (
      await send('Runtime.evaluate', { expression: 'navigator.userAgent', returnByValue: true })
    ).result.value;
    ws.close();
    return { ...JSON.parse(res.result.value), userAgent: ua };
  } finally {
    proc.kill();
  }
}

async function runFirefox() {
  writeFileSync(
    join(profile, 'user.js'),
    [
      'user_pref("browser.shell.checkDefaultBrowser", false);',
      'user_pref("browser.startup.homepage_override.mstone", "ignore");',
      'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
      'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);',
      'user_pref("app.update.disabledForTesting", true);',
      ...(process.env.DEBUG ? ['user_pref("remote.log.level", "Trace");'] : []),
    ].join('\n'),
  );
  const proc = spawn(
    binary,
    [
      '--headless',
      '--no-remote',
      '--profile',
      profile,
      `--remote-debugging-port=${port}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  let stderr = '';
  proc.stderr.on('data', (d) => (stderr += d));
  try {
    let wsUrl;
    for (let i = 0; i < 600 && !wsUrl; i++) {
      wsUrl = stderr.match(/WebDriver BiDi listening on (ws:\/\/\S+)/)?.[1];
      if (!wsUrl) await sleep(200);
    }
    if (!wsUrl)
      throw new Error(`Firefox did not start WebDriver BiDi. stderr:\n${stderr.slice(-2000)}`);
    if (process.env.DEBUG) proc.stderr.on('data', (d) => process.stderr.write(d));
    const { ws, send } = await connect(`${wsUrl}/session`, (msg) => {
      if (msg.method === 'log.entryAdded' && msg.params.level === 'error')
        errors.push(msg.params.text);
    });
    await send('session.new', { capabilities: { alwaysMatch: {} } });
    await send('session.subscribe', { events: ['log.entryAdded'] });
    const { contexts } = await send('browsingContext.getTree', {});
    const context = contexts[0].context;
    await send('browsingContext.navigate', { context, url, wait: 'complete' });
    const evaluate = async (expression) => {
      const r = await send('script.evaluate', {
        expression,
        target: { context },
        awaitPromise: true,
      });
      if (r.type === 'exception') throw new Error(r.exceptionDetails.text);
      return r.result.value;
    };
    const out = {
      ...JSON.parse(await evaluate(EXPR)),
      userAgent: await evaluate('navigator.userAgent'),
    };
    await send('session.end').catch(() => {});
    ws.close();
    return out;
  } finally {
    proc.kill();
  }
}

let result;
const mismatches = [];
try {
  result = browser === 'chromium' ? await runChromium() : await runFirefox();
  if (result.rapier !== golden.rapier)
    mismatches.push(`Rapier ${result.rapier} != golden ${golden.rapier}`);
  for (const [step, hash] of Object.entries(golden.hashes)) {
    if (result.hashes[step] !== hash)
      mismatches.push(`step ${step}: ${result.hashes[step]} != golden ${hash}`);
  }
  // The 3D room fixture (milestone 12).
  for (const [step, hash] of Object.entries(tabletopGolden.hashes)) {
    if (result.tabletop?.[step] !== hash)
      mismatches.push(`3D step ${step}: ${result.tabletop?.[step]} != golden ${hash}`);
  }
} catch (e) {
  errors.push(String(e.message ?? e));
} finally {
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
console.log(
  JSON.stringify({ browser, ...result, golden: golden.hashes, mismatches, errors }, null, 2),
);
if (mismatches.length) console.log(`FAIL: ${browser} diverges from golden`);
else if (errors.length || !result)
  console.log(`ERROR: ${browser} run did not complete (no determinism verdict)`);
else console.log(`PASS: ${browser} matches golden`);
process.exit(mismatches.length || errors.length || !result ? 1 : 0);
