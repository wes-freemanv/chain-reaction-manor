// Dev-only overlay for the milestone 01 exit condition: shows the step count and whether the
// step-1200 hash matches the committed golden hash. Loaded only when import.meta.env.DEV.
import golden from '../../tests/golden/domino-run.json';

export interface FixtureHud {
  update(step: number, hashes: Readonly<Record<string, string>>): void;
}

export const GOLDEN_HASHES: Readonly<Record<string, string>> = golden.hashes;

export function createFixtureHud(container: HTMLElement): FixtureHud {
  const el = document.createElement('div');
  el.className = 'dev-hud';
  container.appendChild(el);
  let last = '';
  return {
    update(step, hashes) {
      const end = hashes['1200'];
      const verdict = !end
        ? 'running…'
        : end === GOLDEN_HASHES['1200']
          ? `✓ matches golden (${end.slice(0, 12)}…)`
          : `✗ MISMATCH (${end.slice(0, 12)}…)`;
      const text = `domino-run · step ${step} · ${verdict} · R = rebuild`;
      if (text !== last) el.textContent = last = text;
    },
  };
}
