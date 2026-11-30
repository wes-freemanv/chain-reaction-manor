// Freestyle "My devices" panel (milestone 07): name, Save, the saved-device list (Load /
// Delete), New, and share codes (Copy / Paste). Everything shown back to the player goes
// through textContent; device names are the player's own text.
import type { LevelDef } from '../levels/types.ts';
import { decodeShareCode, encodeShareCode } from '../levels/share-code.ts';
import { createDeviceStore, type StorageLike } from '../game/device-store.ts';

export interface FreestylePanelDeps {
  /** The device on the board right now. */
  current(name: string): LevelDef;
  /** Replace the board with this device (or the blank bench for New). */
  load(level: LevelDef | null): void;
}

/** window.localStorage, or null when the browser blocks it. */
function browserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createFreestylePanel(root: HTMLElement, deps: FreestylePanelDeps) {
  const store = createDeviceStore(browserStorage());
  const panel = document.createElement('aside');
  panel.className = 'editor-panel freestyle-panel';
  panel.innerHTML = `
    <h2>Freestyle</h2>
    <p class="editor-help">Build anything: every part, as many as you like. Add a bell or cup to give your device a goal. Planks: <kbd>[</kbd> <kbd>]</kbd> resize.</p>
    <label>Device name <input id="freestyle-name" autocomplete="off" maxlength="40" placeholder="My machine"></label>
    <div class="editor-actions">
      <button type="button" id="freestyle-save">Save</button>
      <button type="button" id="freestyle-new" class="quiet">New</button>
    </div>
    <p class="editor-status" id="freestyle-status" role="status"></p>
    <h3>My devices</h3>
    <ul class="freestyle-devices" id="freestyle-devices"></ul>
    <h3>Share</h3>
    <textarea id="freestyle-code" rows="4" spellcheck="false" placeholder="Paste a share code here"></textarea>
    <div class="editor-actions">
      <button type="button" id="freestyle-share" class="quiet">Copy share code</button>
      <button type="button" id="freestyle-paste" class="quiet">Load share code</button>
    </div>`;
  root.appendChild(panel);

  const $ = <T extends HTMLElement>(sel: string) => panel.querySelector<T>(sel)!;
  const nameIn = $<HTMLInputElement>('#freestyle-name');
  const codeIn = $<HTMLTextAreaElement>('#freestyle-code');
  const status = $<HTMLElement>('#freestyle-status');
  const list = $<HTMLUListElement>('#freestyle-devices');

  const say = (text: string, bad = false) => {
    status.textContent = text;
    status.classList.toggle('bad', bad);
  };

  const render = () => {
    list.replaceChildren();
    const devices = store.list();
    if (devices.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No saved devices yet.';
      list.appendChild(empty);
    }
    for (const d of devices) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = d.name;
      const load = document.createElement('button');
      load.type = 'button';
      load.className = 'quiet';
      load.textContent = 'Load';
      load.dataset.load = d.name;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'quiet danger';
      del.textContent = 'Delete';
      del.dataset.delete = d.name;
      li.append(name, load, del);
      list.appendChild(li);
    }
  };
  render();

  $('#freestyle-save').addEventListener('click', () => {
    const name = nameIn.value.trim();
    const r = store.save(name, deps.current(name || 'device'), Date.now());
    if (!r.ok) return say(r.error, true);
    render();
    say(`Saved "${name}".`);
  });

  $('#freestyle-new').addEventListener('click', () => {
    deps.load(null);
    nameIn.value = '';
    say('New device: a fresh bench.');
  });

  list.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button');
    if (!btn) return;
    if (btn.dataset.load !== undefined) {
      const level = store.load(btn.dataset.load);
      if (!level) return say('That device could not be loaded.', true);
      deps.load(level);
      nameIn.value = level.name;
      say(`Loaded "${level.name}".`);
    } else if (btn.dataset.delete !== undefined) {
      // Two-step delete: the first click arms it, the second confirms.
      if (btn.dataset.armed !== '1') {
        btn.dataset.armed = '1';
        btn.textContent = 'Sure?';
        return;
      }
      store.remove(btn.dataset.delete);
      render();
      say(`Deleted "${btn.dataset.delete}".`);
    }
  });

  $('#freestyle-share').addEventListener('click', async () => {
    const name = nameIn.value.trim() || 'My device';
    const code = await encodeShareCode(deps.current(name));
    codeIn.value = code;
    try {
      await navigator.clipboard.writeText(code);
      say(`Share code copied (${code.length} characters). Paste it anywhere.`);
    } catch {
      codeIn.select();
      say('Share code is in the box: copy it from there.');
    }
  });

  $('#freestyle-paste').addEventListener('click', async () => {
    const r = await decodeShareCode(codeIn.value);
    if (!r.ok) return say(r.errors.join(' · '), true);
    deps.load(r.level);
    nameIn.value = r.level.name;
    say(`Loaded "${r.level.name}" from a share code.`);
  });
}
