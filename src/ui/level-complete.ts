// Level-complete panel (milestones 09–10): shown when a Garage level's run earns Works. Lists
// the medals: Works, Elegance (cost / budget), Spectacle (score / threshold, filled in live
// as the run continues) and the Robustness seal (tested in a worker). Next level (when there
// is one), Retry (Reset) and Levels. Hidden again on Reset.
import { routeHref } from './links.ts';

export interface MedalRow {
  earned: boolean;
  /** Shown beside the medal, e.g. "cost 2 / 2". */
  detail: string;
  /** Robustness while its test runs. */
  pending?: boolean;
}

export function createLevelComplete(
  root: HTMLElement,
  opts: { nextId: string | null; nextName: string | null; onRetry(): void },
) {
  const panel = document.createElement('div');
  panel.className = 'level-complete';
  panel.hidden = true;
  panel.innerHTML = `<p class="lc-title">Level complete</p><ul class="lc-medals"></ul><div class="lc-actions"></div>`;
  const medalsList = panel.querySelector('.lc-medals')!;
  const rows = new Map<string, HTMLLIElement>();
  for (const [key, label, glyph] of [
    ['works', 'Works', '✔'],
    ['elegance', 'Elegance', '◆'],
    ['spectacle', 'Spectacle', '★'],
    ['robust', 'Robustness seal', '⬢'],
  ] as const) {
    const li = document.createElement('li');
    li.dataset.medal = key;
    li.innerHTML = `<span class="lc-glyph">${glyph}</span><span class="lc-label">${label}</span><span class="lc-detail"></span>`;
    medalsList.appendChild(li);
    rows.set(key, li);
  }
  const actions = panel.querySelector('.lc-actions')!;
  if (opts.nextId) {
    const next = document.createElement('a');
    next.dataset.action = 'next';
    next.className = 'lc-primary';
    next.href = routeHref({ level: opts.nextId });
    next.textContent = `Next: ${opts.nextName ?? 'level'}`;
    actions.appendChild(next);
  } else {
    const done = document.createElement('span');
    done.className = 'lc-done';
    done.textContent = 'That was the last Garage level!';
    actions.appendChild(done);
  }
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.dataset.action = 'retry';
  retry.textContent = 'Retry (R)';
  retry.addEventListener('click', () => opts.onRetry());
  const levels = document.createElement('a');
  levels.dataset.action = 'levels';
  levels.href = routeHref('levels');
  levels.textContent = 'Levels';
  actions.append(retry, levels);
  root.appendChild(panel);

  return {
    show() {
      panel.hidden = false;
    },
    hide() {
      panel.hidden = true;
    },
    /** Updates one medal row (values are numbers formatted by the caller). */
    set(key: 'works' | 'elegance' | 'spectacle' | 'robust', row: MedalRow) {
      const li = rows.get(key)!;
      li.dataset.earned = String(row.earned);
      li.dataset.pending = String(!!row.pending);
      li.querySelector('.lc-detail')!.textContent = row.detail;
    },
  };
}
