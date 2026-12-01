// Parts tray (feel decision 10): a bottom bar of icon cards with name, count badge and hotkey.
// Cards are greyed out at 0. Picking never steals keyboard focus (Space must stay "Run").
import { PART_KINDS, type PartKind } from '../sim/catalog.ts';
import { MATERIALS, type MaterialId } from '../sim/materials.ts';
import { PART_ICONS } from '../render/parts/index.ts';
import { MATERIAL_LOOKS } from '../render/materials.ts';

export interface TraySlotView {
  kind: PartKind;
  count: number;
  /** Material shown on the card: the held/selected part's, else the slot default. */
  mat: MaterialId;
  /** More than one material allowed: Tab swaps. */
  swappable: boolean;
}

export interface Tray {
  update(slots: readonly TraySlotView[], holdingKind: PartKind | null): void;
  shake(): void;
  /** Gamepad prompts hide the 1–9 key glyphs (the D-pad cycles the tray instead). */
  setPad(on: boolean): void;
  /** Hidden while a run plays, so it never covers the camera's shots (milestone 09). */
  setAway(on: boolean): void;
  readonly away: boolean;
}

export function createTray(
  root: HTMLElement,
  slots: readonly { kind: PartKind }[],
  onPick: (slot: number) => void,
): Tray {
  const bar = document.createElement('div');
  bar.className = 'tray';
  if (slots.length === 0) bar.hidden = true;
  const cards = slots.map(({ kind }, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'tray-card';
    card.tabIndex = -1;
    card.dataset.slot = String(i);
    card.dataset.kind = kind;
    card.innerHTML = `${PART_ICONS[kind]}<span class="tray-name">${PART_KINDS[kind].label}</span><span class="tray-mat"></span><span class="tray-count"></span>${i < 9 ? `<kbd class="tray-key">${i + 1}</kbd>` : ''}`;
    card.addEventListener('mousedown', (e) => {
      e.preventDefault(); // keep focus on the game
      onPick(i);
    });
    bar.appendChild(card);
    return card;
  });
  root.appendChild(bar);

  let lastKey = '';
  return {
    update(state, holdingKind) {
      const key = JSON.stringify([state, holdingKind]);
      if (key === lastKey) return;
      lastKey = key;
      state.forEach((s, i) => {
        const card = cards[i];
        card.querySelector('.tray-count')!.textContent = s.count >= 900 ? '∞' : `×${s.count}`;
        card.classList.toggle('empty', s.count === 0);
        card.classList.toggle('active', s.kind === holdingKind);
        card.style.setProperty('--mat', MATERIAL_LOOKS[s.mat].swatch);
        const mat = card.querySelector<HTMLElement>('.tray-mat')!;
        mat.textContent = s.swappable ? `${MATERIALS[s.mat].label} ⇥` : MATERIALS[s.mat].label;
        mat.title = s.swappable ? 'Tab / right-click: swap material' : 'Fixed material';
      });
    },
    setAway(on) {
      bar.classList.toggle('away', on);
    },
    get away() {
      return bar.classList.contains('away');
    },
    setPad(on) {
      bar.classList.toggle('pad', on);
    },
    shake() {
      bar.classList.remove('shake');
      void bar.offsetWidth; // restart the CSS animation
      bar.classList.add('shake');
    },
  };
}
