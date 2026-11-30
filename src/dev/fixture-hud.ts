// Dev-only overlay for fixture levels (e.g. ?level=domino-run): shows whether the run's
// step-1200 hash matches the level's golden hash. Loaded only when import.meta.env.DEV.
export interface FixtureHud {
  update(step: number, hashes: Readonly<Record<string, string>>): void;
}

export function createFixtureHud(
  container: HTMLElement,
  golden: Readonly<Record<string, string>>,
): FixtureHud {
  const el = document.createElement('div');
  el.className = 'dev-hud';
  container.appendChild(el);
  let last = '';
  return {
    update(step, hashes) {
      const end = hashes['1200'];
      const verdict = !end
        ? 'Space = run'
        : end === golden['1200']
          ? `✓ matches golden (${end.slice(0, 12)}…)`
          : `✗ MISMATCH (${end.slice(0, 12)}…)`;
      const text = `golden check · step ${step} · ${verdict} · R = reset`;
      if (text !== last) el.textContent = last = text;
    },
  };
}
