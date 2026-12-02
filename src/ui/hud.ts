// Mode label and control hints, top left. Subscribes to the event bus for mode and run end.
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents } from '../core/events.ts';

const HINTS = {
  kbm: {
    build:
      '1–9 pick · click place · drag move · Q/E rotate · Tab material · Ctrl+wheel fine · Shift free · Del delete · Space run',
    run: 'Space pause · , / . step · T slow-mo · R reset · wheel / WASD / middle-drag camera',
  },
  // Gamepad prompts (milestone 03), Xbox and PlayStation glyphs. Icon art: /design-game.
  xbox: {
    build:
      'D-pad pick · Ⓐ place / grab · LB/RB rotate · LT/RT fine · Ⓧ material · Ⓑ delete · hold Ⓨ free · Start run',
    run: 'Start pause · LT/RT scrub (paused) · Ⓨ slow-mo · Back reset · right stick pan · D-pad zoom',
  },
  playstation: {
    build:
      'D-pad pick · ✕ place / grab · L1/R1 rotate · L2/R2 fine · □ material · ○ delete · hold △ free · Options run',
    run: 'Options pause · L2/R2 scrub (paused) · △ slow-mo · Share reset · right stick pan · D-pad zoom',
  },
} as const;

export type PromptSet = keyof typeof HINTS;

/** Rooms (milestone 12): building from above, with turn, tilt, lift and focus areas. */
const ROOM_HINTS: Record<PromptSet, { build: string; run: string }> = {
  kbm: {
    build:
      '1–9 pick · click place · drag move · Q/E turn · Z/C tilt · PgUp/PgDn lift · Tab material · F view · WASD pan · middle-drag orbit · Space run',
    run: 'Space pause · , / . step · T slow-mo · R reset · F view',
  },
  xbox: {
    build:
      'D-pad pick · Ⓐ place / grab · LB/RB turn · LT/RT tilt · D-pad ↑↓ lift · Ⓧ material · R-click view · Start run',
    run: 'Start pause · LT/RT scrub (paused) · Ⓨ slow-mo · Back reset',
  },
  playstation: {
    build:
      'D-pad pick · ✕ place / grab · L1/R1 turn · L2/R2 tilt · D-pad ↑↓ lift · □ material · R3 view · Options run',
    run: 'Options pause · L2/R2 scrub (paused) · △ slow-mo · Share reset',
  },
};

export interface LevelLink {
  id: string;
  name: string;
  current: boolean;
}

export function createHud(
  root: HTMLElement,
  bus: EventBus<GameEvents>,
  levelName: string,
  levels: readonly LevelLink[] = [],
  room = false,
): { setPrompts(set: PromptSet): void; setTargets(text: string): void } {
  const el = document.createElement('div');
  el.className = 'hud';
  el.innerHTML =
    '<div class="hud-mode"></div><div class="hud-level"></div><div class="hud-hint"></div>';
  root.appendChild(el);
  const mode = el.querySelector<HTMLElement>('.hud-mode')!;
  const hint = el.querySelector<HTMLElement>('.hud-hint')!;
  el.querySelector<HTMLElement>('.hud-level')!.textContent = levelName;
  if (levels.length > 0) {
    // Level picker: plain #<id> links (main.ts reloads on hashchange). Never keep focus, so
    // Space stays "Run".
    const nav = document.createElement('nav');
    nav.className = 'hud-levels';
    for (const l of levels) {
      const a = document.createElement('a');
      // Query-style URLs (dev) use query links, since ?level beats the hash; hosted builds
      // only keep the hash.
      const target =
        l.id === 'editor' || l.id === 'freestyle' || l.id === 'levels'
          ? l.id
          : `level=${encodeURIComponent(l.id)}`;
      a.href = location.search ? `?${target}` : `#${l.id}`;
      a.textContent = l.name;
      a.tabIndex = -1;
      if (l.current) a.setAttribute('aria-current', 'page');
      a.addEventListener('mouseup', () => a.blur());
      nav.appendChild(a);
    }
    el.appendChild(nav);
  }

  let prompts: PromptSet = 'kbm';
  let phase: 'build' | 'run' = 'build';
  const show = (label: string, p: 'build' | 'run') => {
    mode.textContent = label;
    phase = p;
    hint.textContent = (room ? ROOM_HINTS : HINTS)[prompts][p];
  };
  show('BUILD', 'build');
  bus.on('modeChanged', ({ mode: m, sub }) => {
    if (m === 'build') show('BUILD', 'build');
    else show(sub === 'arming' ? 'READY…' : sub === 'paused' ? 'PAUSED' : 'RUNNING', 'run');
  });
  bus.on('runEnded', ({ reason, works }) =>
    show(
      (reason === 'settled' ? 'RUN ENDED · settled' : 'RUN ENDED · time cap') +
        (works ? ' · WORKS!' : ''),
      'run',
    ),
  );

  // Works banner (milestone 05): shown when the last goal fires, hidden on Reset.
  const banner = document.createElement('div');
  banner.className = 'hud-works';
  banner.textContent = 'WORKS!';
  banner.hidden = true;
  root.appendChild(banner);
  bus.on('goalHit', ({ all }) => {
    if (!all) return;
    banner.hidden = false;
    banner.classList.remove('pop');
    void banner.offsetWidth; // restart the CSS animation
    banner.classList.add('pop');
  });
  bus.on('modeChanged', ({ mode: m }) => {
    if (m === 'build') banner.hidden = true;
  });
  // Medal targets and the running part cost (milestone 10), under the level name.
  const targets = document.createElement('div');
  targets.className = 'hud-targets';
  el.insertBefore(targets, hint);
  return {
    setTargets(text) {
      if (targets.textContent !== text) targets.textContent = text;
    },
    setPrompts(set) {
      prompts = set;
      hint.textContent = (room ? ROOM_HINTS : HINTS)[prompts][phase];
    },
  };
}
