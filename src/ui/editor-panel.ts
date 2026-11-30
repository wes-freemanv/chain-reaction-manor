// Level editor side panel (milestone 06): level id and name, the player's tray, Save to the
// project (dev server), Copy JSON, Load JSON, and a validation line. Values typed here are
// plain text: everything shown back to the user goes through textContent.
import { PART_KINDS, type PartKind } from '../sim/catalog.ts';
import { MATERIALS } from '../sim/materials.ts';
import { parseLevel, serializeLevel } from '../levels/level-io.ts';
import type { LevelDef, TraySlot } from '../levels/types.ts';
import { PLAYER_KINDS } from '../game/editor.ts';

export interface EditorPanelDeps {
  /** The level being authored, built from the editor's parts and the panel's fields. */
  current(meta: { id: string; name: string; tray: TraySlot[] }): LevelDef;
  /** Replace the editor's parts with this level (Load). */
  load(level: LevelDef): void;
  /** Dev server save endpoint available. */
  canSave: boolean;
}

interface TrayRow {
  count: HTMLInputElement;
  mats: Map<string, HTMLInputElement>;
}

export function createEditorPanel(root: HTMLElement, start: LevelDef, deps: EditorPanelDeps) {
  const panel = document.createElement('aside');
  panel.className = 'editor-panel';
  panel.innerHTML = `
    <h2>Level editor</h2>
    <label>Level id <input id="editor-level-id" spellcheck="false" autocomplete="off"></label>
    <label>Name <input id="editor-level-name" autocomplete="off"></label>
    <div class="editor-actions">
      <button type="button" id="editor-save">Save to project</button>
      <button type="button" id="editor-copy">Copy JSON</button>
    </div>
    <p class="editor-status" id="editor-status" role="status"></p>
    <h3>Player tray</h3>
    <table class="editor-tray"><tbody></tbody></table>
    <details>
      <summary>Load JSON</summary>
      <textarea id="editor-load-text" rows="6" spellcheck="false"></textarea>
      <button type="button" id="editor-load">Load</button>
    </details>
    <p class="editor-help">Place anything from the tray, goals included. Planks: <kbd>[</kbd> <kbd>]</kbd> width, Shift+<kbd>[</kbd> <kbd>]</kbd> height. <kbd>Space</kbd> test-runs, <kbd>R</kbd> resets.</p>`;
  root.appendChild(panel);

  const $ = <T extends HTMLElement>(sel: string) => panel.querySelector<T>(sel)!;
  const idIn = $<HTMLInputElement>('#editor-level-id');
  const nameIn = $<HTMLInputElement>('#editor-level-name');
  const status = $<HTMLElement>('#editor-status');
  const save = $<HTMLButtonElement>('#editor-save');
  save.hidden = !deps.canSave;

  // Tray table: one row per player kind, count + material allowlist.
  const rows = new Map<PartKind, TrayRow>();
  const tbody = panel.querySelector('tbody')!;
  for (const kind of PLAYER_KINDS) {
    const tr = document.createElement('tr');
    const name = document.createElement('td');
    name.textContent = PART_KINDS[kind].label;
    const countTd = document.createElement('td');
    const count = document.createElement('input');
    count.type = 'number';
    count.min = '0';
    count.max = '99';
    count.id = `editor-tray-count-${kind}`;
    countTd.appendChild(count);
    const matsTd = document.createElement('td');
    const mats = new Map<string, HTMLInputElement>();
    if (PART_KINDS[kind].materials.length > 1) {
      for (const m of PART_KINDS[kind].materials) {
        const label = document.createElement('label');
        label.className = 'editor-mat';
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.id = `editor-tray-mat-${kind}-${m}`;
        label.append(box, MATERIALS[m].label);
        matsTd.appendChild(label);
        mats.set(m, box);
      }
    }
    tr.append(name, countTd, matsTd);
    tbody.appendChild(tr);
    rows.set(kind, { count, mats });
  }

  const fill = (level: LevelDef) => {
    idIn.value = level.id;
    nameIn.value = level.name;
    for (const [kind, row] of rows) {
      const slot = level.tray.find((s) => s.kind === kind);
      row.count.value = String(slot?.count ?? 0);
      for (const [m, box] of row.mats)
        box.checked = !slot?.materials || slot.materials.includes(m as never);
    }
  };
  fill(start);

  const trayFromRows = (): TraySlot[] => {
    const out: TraySlot[] = [];
    for (const [kind, row] of rows) {
      const count = Math.max(0, Math.floor(Number(row.count.value) || 0));
      if (count === 0) continue;
      const chosen = [...row.mats].filter(([, b]) => b.checked).map(([m]) => m);
      const all = row.mats.size;
      out.push(
        chosen.length > 0 && chosen.length < all
          ? { kind, count, materials: chosen as TraySlot['materials'] }
          : { kind, count },
      );
    }
    return out;
  };

  const level = () =>
    deps.current({ id: idIn.value.trim(), name: nameIn.value.trim(), tray: trayFromRows() });

  const say = (text: string, bad = false) => {
    status.textContent = text;
    status.classList.toggle('bad', bad);
  };
  /** Validated JSON text, or null (and the errors shown). */
  const checked = (): string | null => {
    const text = serializeLevel(level());
    const r = parseLevel(text);
    if (!r.ok) {
      say(r.errors.join(' · '), true);
      return null;
    }
    return text;
  };

  save.addEventListener('click', async () => {
    const text = checked();
    if (!text) return;
    const id = idIn.value.trim();
    say('Saving…');
    try {
      // Reopen this level if Vite reloads the page after the new file lands.
      history.replaceState(null, '', `?editor&level=${encodeURIComponent(id)}`);
      const res = await fetch('/__levels/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: text,
      });
      const body = (await res.json()) as { ok: boolean; file?: string; errors?: string[] };
      if (body.ok) say(`Saved ${body.file}. Play it at ?level=${id}`);
      else say((body.errors ?? ['save failed']).join(' · '), true);
    } catch (e) {
      say(`Save failed: ${(e as Error).message}`, true);
    }
  });

  $('#editor-copy').addEventListener('click', async () => {
    const text = checked();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      say('Level JSON copied.');
    } catch {
      $<HTMLTextAreaElement>('#editor-load-text').value = text;
      $<HTMLDetailsElement>('details').open = true;
      say('Clipboard blocked: the JSON is in the box below to copy by hand.');
    }
  });

  $('#editor-load').addEventListener('click', () => {
    const r = parseLevel($<HTMLTextAreaElement>('#editor-load-text').value);
    if (!r.ok) return say(r.errors.join(' · '), true);
    deps.load(r.level);
    fill(r.level);
    say(`Loaded ${r.level.id} (${r.level.parts.length} parts).`);
  });

  // Live validation line while typing.
  panel.addEventListener('input', () => {
    if (checked()) say('Valid level.');
  });

  return {
    meta: () => ({ id: idIn.value.trim(), name: nameIn.value.trim(), tray: trayFromRows() }),
  };
}
