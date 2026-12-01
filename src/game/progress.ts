// Level progress (milestone 09): which Garage levels are solved, saved in the browser. Level 1
// is always unlocked; level n unlocks once level n − 1 is solved. Every storage access is
// guarded: blocked, full or corrupt storage reads as "nothing solved" and never throws, and
// a solve still counts for the rest of the session.
import type { StorageLike } from './device-store.ts';

export const PROGRESS_KEY = 'crm.progress.v1';
export type LevelState = 'solved' | 'unlocked' | 'locked';

export function createProgress(storage: StorageLike | null, order: readonly string[]) {
  const solved = new Set<string>();
  try {
    const data = JSON.parse(storage?.getItem(PROGRESS_KEY) ?? '{}') as { solved?: unknown };
    if (Array.isArray(data.solved))
      for (const id of data.solved)
        if (typeof id === 'string' && order.includes(id)) solved.add(id);
  } catch {
    // corrupt or blocked: start fresh
  }

  return {
    /** Solved level ids, in play order. */
    solved(): string[] {
      return order.filter((id) => solved.has(id));
    },
    state(id: string): LevelState {
      if (solved.has(id)) return 'solved';
      const i = order.indexOf(id);
      return i === 0 || (i > 0 && solved.has(order[i - 1])) ? 'unlocked' : 'locked';
    },
    /** The level after `id` in play order, or null for the last one. */
    next(id: string): string | null {
      const i = order.indexOf(id);
      return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
    },
    solve(id: string): void {
      solved.add(id);
      try {
        storage?.setItem(PROGRESS_KEY, JSON.stringify({ solved: this.solved() }));
      } catch {
        // kept in memory for this session
      }
    },
  };
}
