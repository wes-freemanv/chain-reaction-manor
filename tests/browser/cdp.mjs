// Shared headless-Chrome driver over the DevTools protocol. No npm dependencies.
// Used by scripts/smoke-boot.mjs and the gameplay browser tests.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';

export const DEFAULT_CHROME = join(
  homedir(),
  '.cache/chrome-for-testing/chrome-headless-shell-linux64/chrome-headless-shell',
);
// Profiles live on disk, not /tmp (RAM-backed tmpfs on the dev machine).
const PROFILE_ROOT = join(homedir(), '.cache/crm-browser-profiles');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KEYS = {
  Space: { key: ' ', vk: 32 },
  KeyQ: { key: 'q', vk: 81 },
  KeyE: { key: 'e', vk: 69 },
  KeyR: { key: 'r', vk: 82 },
  Escape: { key: 'Escape', vk: 27 },
  Tab: { key: 'Tab', vk: 9 },
  BracketLeft: { key: '[', vk: 219 },
  Comma: { key: ',', vk: 188 },
  Period: { key: '.', vk: 190 },
  KeyT: { key: 't', vk: 84 },
  KeyF: { key: 'f', vk: 70 },
  KeyZ: { key: 'z', vk: 90 },
  KeyC: { key: 'c', vk: 67 },
  PageUp: { key: 'PageUp', vk: 33 },
  PageDown: { key: 'PageDown', vk: 34 },
  BracketRight: { key: ']', vk: 221 },
  Delete: { key: 'Delete', vk: 46 },
  ShiftLeft: { key: 'Shift', vk: 16 },
  ...Object.fromEntries(
    Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, { key: String(i + 1), vk: 49 + i }]),
  ),
};

export async function launchChrome({ width = 1280, height = 720, chromePath } = {}) {
  const binary = chromePath ?? process.env.CHROME_PATH ?? DEFAULT_CHROME;
  mkdirSync(PROFILE_ROOT, { recursive: true });
  const profile = mkdtempSync(join(PROFILE_ROOT, 'cdp-'));
  const port = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(
    binary,
    [
      '--headless',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      `--window-size=${width},${height}`,
      // Chrome refuses to start as root without this (e.g. cloud containers).
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  const errors = [];
  let wsUrl;
  for (let i = 0; i < 300 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    } catch {
      // Chrome not listening yet
    }
    if (!wsUrl) await sleep(200);
  }
  if (!wsUrl) {
    proc.kill();
    throw new Error('Chrome did not expose a debug target within 60 s');
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (
      msg.method === 'Runtime.consoleAPICalled' &&
      ['error', 'assert'].includes(msg.params.type)
    ) {
      errors.push(
        'console.error: ' + msg.params.args.map((a) => a.value ?? a.description).join(' '),
      );
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push('exception: ' + (d.exception?.description ?? d.text));
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push('log: ' + msg.params.entry.text);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, (msg) =>
        msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result),
      );
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
    }
    return res.result.value;
  };

  const page = {
    errors,
    send,
    evaluate,
    async goto(url, { hook = 'render_game_to_text' } = {}) {
      await send('Page.navigate', { url });
      for (let i = 0; i < 300; i++) {
        await sleep(200);
        const ready = await evaluate(`typeof window.${hook} === 'function'`).catch(() => false);
        if (ready) return;
      }
      throw new Error(`window.${hook} never appeared at ${url}`);
    },
    /** Parsed render_game_to_text() snapshot. */
    async state() {
      return JSON.parse(await evaluate('window.render_game_to_text()'));
    },
    async advance(ms) {
      await evaluate(`window.advanceTime(${ms})`);
    },
    async keyDown(code) {
      const k = KEYS[code];
      if (!k) throw new Error(`unknown key ${code}`);
      await send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        code,
        key: k.key,
        windowsVirtualKeyCode: k.vk,
      });
    },
    async keyUp(code) {
      const k = KEYS[code];
      await send('Input.dispatchKeyEvent', {
        type: 'keyUp',
        code,
        key: k.key,
        windowsVirtualKeyCode: k.vk,
      });
    },
    async key(code) {
      await page.keyDown(code);
      await page.keyUp(code);
    },
    async mouseMove(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    },
    async mouseDown(x, y, button = 'left') {
      await send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x,
        y,
        button,
        buttons: 1,
        clickCount: 1,
      });
    },
    async mouseUp(x, y, button = 'left') {
      await send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x,
        y,
        button,
        buttons: 0,
        clickCount: 1,
      });
    },
    async click(x, y) {
      await page.mouseMove(x, y);
      await page.mouseDown(x, y);
      await page.mouseUp(x, y);
    },
    /** Board mm -> CSS px, via the game's dev hook (rooms: x, height y, depth z). */
    async boardToScreen(x, y, z = 0) {
      return evaluate(`window.boardToScreen(${x}, ${y}, ${z})`);
    },
    async screenshot(path) {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, Buffer.from(shot.data, 'base64'));
      return path;
    },
    async close() {
      ws.close();
      proc.kill();
      await sleep(300);
      rmSync(profile, { recursive: true, force: true });
    },
  };
  return page;
}

/** Tiny assertion collector so a browser test reports every failure, not just the first. */
export function checker() {
  const failures = [];
  return {
    failures,
    ok(cond, msg) {
      if (!cond) failures.push(msg);
      return cond;
    },
    eq(actual, expected, msg) {
      const a = JSON.stringify(actual);
      const e = JSON.stringify(expected);
      if (a !== e) failures.push(`${msg}: expected ${e}, got ${a}`);
      return a === e;
    },
  };
}
