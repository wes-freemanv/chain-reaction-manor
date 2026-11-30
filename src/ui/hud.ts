// Mode label and control hints, top left. Subscribes to the event bus for mode and run end.
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents } from '../core/events.ts';

const HINTS = {
  build:
    '1–9 pick · click place · drag move · Q/E rotate · Tab material · Ctrl+wheel fine · Shift free · Del delete · Space run',
  run: 'Space pause · R reset · wheel / WASD / middle-drag camera',
} as const;

export function createHud(root: HTMLElement, bus: EventBus<GameEvents>, levelName: string): void {
  const el = document.createElement('div');
  el.className = 'hud';
  el.innerHTML =
    '<div class="hud-mode"></div><div class="hud-level"></div><div class="hud-hint"></div>';
  root.appendChild(el);
  const mode = el.querySelector<HTMLElement>('.hud-mode')!;
  const hint = el.querySelector<HTMLElement>('.hud-hint')!;
  el.querySelector<HTMLElement>('.hud-level')!.textContent = levelName;

  const show = (label: string, hints: string) => {
    mode.textContent = label;
    hint.textContent = hints;
  };
  show('BUILD', HINTS.build);
  bus.on('modeChanged', ({ mode: m, sub }) => {
    if (m === 'build') show('BUILD', HINTS.build);
    else show(sub === 'arming' ? 'READY…' : sub === 'paused' ? 'PAUSED' : 'RUNNING', HINTS.run);
  });
  bus.on('runEnded', ({ reason }) =>
    show(reason === 'settled' ? 'RUN ENDED · settled' : 'RUN ENDED · time cap', HINTS.run),
  );
}
