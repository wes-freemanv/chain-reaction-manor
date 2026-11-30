// Authored levels (milestone 06): every src/levels/*.level.json, registered at build time.
// Browser only (Vite import.meta.glob). Invalid files are skipped with a console warning.
import { parseLevel } from './level-io.ts';
import type { LevelDef } from './types.ts';

const files = import.meta.glob('./*.level.json', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

export function jsonLevels(): Record<string, LevelDef> {
  const out: Record<string, LevelDef> = {};
  for (const [path, text] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const r = parseLevel(text);
    if (r.ok) out[r.level.id] = r.level;
    else console.warn(`Skipping ${path}:\n  ${r.errors.join('\n  ')}`);
  }
  return out;
}
