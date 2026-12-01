// Level-complete panel (milestone 09): shown when a Garage level's run earns Works. Next level
// (when there is one), Retry (Reset) and Levels. Hidden again on Reset.
import { routeHref } from './links.ts';

export function createLevelComplete(
  root: HTMLElement,
  opts: { nextId: string | null; nextName: string | null; onRetry(): void },
) {
  const panel = document.createElement('div');
  panel.className = 'level-complete';
  panel.hidden = true;
  panel.innerHTML = `<p class="lc-title">Level complete</p><div class="lc-actions"></div>`;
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
  };
}
