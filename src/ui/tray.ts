// Parts tray (feel decision 10): a bottom bar of icon cards with name, count badge and hotkey.
// Cards are greyed out at 0. Picking never steals keyboard focus (Space must stay "Run").
import { PART_KINDS, type PartKind } from '../sim/catalog.ts';

const ICONS: Record<PartKind, string> = {
  ball: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="11" fill="#b8bcc4" stroke="#5d6168" stroke-width="2"/><circle cx="16" cy="16" r="3" fill="#fff" opacity=".7"/></svg>',
  plank:
    '<svg viewBox="0 0 40 40"><rect x="4" y="17" width="32" height="6" rx="1.5" fill="#c8955a" stroke="#7a5530" stroke-width="1.5" transform="rotate(-18 20 20)"/></svg>',
  box: '<svg viewBox="0 0 40 40"><rect x="10" y="10" width="20" height="20" rx="2" fill="#f1e4c8" stroke="#8a7a5a" stroke-width="2"/></svg>',
};

export interface Tray {
  update(slots: readonly { kind: PartKind; count: number }[], holdingKind: PartKind | null): void;
  shake(): void;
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
    card.innerHTML = `${ICONS[kind]}<span class="tray-name">${PART_KINDS[kind].label}</span><span class="tray-count"></span><kbd class="tray-key">${i + 1}</kbd>`;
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
        card.querySelector('.tray-count')!.textContent = `×${s.count}`;
        card.classList.toggle('empty', s.count === 0);
        card.classList.toggle('active', s.kind === holdingKind);
      });
    },
    shake() {
      bar.classList.remove('shake');
      void bar.offsetWidth; // restart the CSS animation
      bar.classList.add('shake');
    },
  };
}
