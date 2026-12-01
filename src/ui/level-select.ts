// Level-select screen (milestone 09): the Garage's levels in play order with solved /
// unlocked / locked state, then Freestyle and the workshop benches. Locked levels have no
// link. Level names come from level files, so they go through textContent.
import type { LevelDef } from '../levels/types.ts';
import type { LevelState, SavedMedals } from '../game/progress.ts';
import { routeHref, type Route } from './links.ts';

export interface SelectEntry {
  level: LevelDef;
  state: LevelState;
  medals: SavedMedals;
}

export function createLevelSelect(
  root: HTMLElement,
  garage: readonly SelectEntry[],
  extras: readonly { route: Route; name: string; note: string }[],
): void {
  const screen = document.createElement('main');
  screen.className = 'level-select';
  screen.innerHTML = `
    <header class="select-head">
      <h1>Chain Reaction Manor</h1>
      <p>The Garage. Build a machine, press Space, and make the goal happen.</p>
    </header>
    <ol class="level-grid"></ol>
    <h2>More</h2>
    <div class="extras-grid"></div>`;
  const grid = screen.querySelector('.level-grid')!;
  garage.forEach(({ level, state, medals }, i) => {
    const li = document.createElement('li');
    const card = document.createElement(state === 'locked' ? 'div' : 'a');
    card.className = `level-card ${state}`;
    card.dataset.level = level.id;
    if (card instanceof HTMLAnchorElement) card.href = routeHref({ level: level.id });
    else card.setAttribute('aria-disabled', 'true');
    const num = document.createElement('span');
    num.className = 'level-num';
    num.textContent = String(i + 1);
    const name = document.createElement('span');
    name.className = 'level-name';
    name.textContent = level.name;
    const badge = document.createElement('span');
    badge.className = 'level-badge';
    badge.textContent = state === 'solved' ? '✓ Solved' : state === 'unlocked' ? 'Play' : 'Locked';
    // Earned medals (milestone 10): Elegance ◆, Spectacle ★, Robustness seal ⬢.
    const row = document.createElement('span');
    row.className = 'level-medals';
    for (const [key, glyph, label] of [
      ['elegance', '◆', 'Elegance'],
      ['spectacle', '★', 'Spectacle'],
      ['robust', '⬢', 'Robustness seal'],
    ] as const) {
      const m = document.createElement('span');
      m.dataset.medal = key;
      m.dataset.earned = String(medals[key]);
      m.title = `${label}${medals[key] ? ' earned' : ''}`;
      m.textContent = glyph;
      row.appendChild(m);
    }
    card.append(num, name, badge, row);
    li.appendChild(card);
    grid.appendChild(li);
  });
  const more = screen.querySelector('.extras-grid')!;
  for (const e of extras) {
    const a = document.createElement('a');
    a.className = 'extra-card';
    a.href = routeHref(e.route);
    const name = document.createElement('strong');
    name.textContent = e.name;
    const note = document.createElement('span');
    note.textContent = e.note;
    a.append(name, note);
    more.appendChild(a);
  }
  root.appendChild(screen);
}
