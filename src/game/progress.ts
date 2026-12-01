// Level progress (milestone 09): which Garage levels are solved, saved in the browser. Level 1
// is always unlocked; level n unlocks once level n − 1 is solved. Every storage access is
// guarded: blocked, full or corrupt storage reads as "nothing solved" and never throws, and
// a solve still counts for the rest of the session.
import type { StorageLike } from './device-store.ts';

export const PROGRESS_KEY = 'crm.progress.v1';
export type LevelState = 'solved' | 'unlocked' | 'locked';

/** Mastery medals kept per level (milestone 10); Works is "solved". */
export interface SavedMedals {
  elegance: boolean;
  spectacle: boolean;
  robust: boolean;
}
const NO_MEDALS: SavedMedals = { elegance: false, spectacle: false, robust: false };

export function createProgress(storage: StorageLike | null, order: readonly string[]) {
  const solved = new Set<string>();
  const medals = new Map<string, SavedMedals>();
  try {
    const data = JSON.parse(storage?.getItem(PROGRESS_KEY) ?? '{}') as {
      solved?: unknown;
      medals?: Record<string, Partial<SavedMedals>>;
    };
    if (Array.isArray(data.solved))
      for (const id of data.solved)
        if (typeof id === 'string' && order.includes(id)) solved.add(id);
    for (const id of order) {
      const m = data.medals?.[id];
      if (m && typeof m === 'object')
        medals.set(id, {
          elegance: m.elegance === true,
          spectacle: m.spectacle === true,
          robust: m.robust === true,
        });
    }
  } catch {
    // corrupt or blocked: start fresh
  }
  const save = () => {
    try {
      storage?.setItem(
        PROGRESS_KEY,
        JSON.stringify({
          solved: order.filter((id) => solved.has(id)),
          medals: Object.fromEntries(medals),
        }),
      );
    } catch {
      // kept in memory for this session
    }
  };
  /** Merges newly earned medals: a medal once earned stays. */
  const merge = (id: string, earned: Partial<SavedMedals>) => {
    const was = medals.get(id) ?? NO_MEDALS;
    medals.set(id, {
      elegance: was.elegance || earned.elegance === true,
      spectacle: was.spectacle || earned.spectacle === true,
      robust: was.robust || earned.robust === true,
    });
  };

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
    /** Records a solve (Works), with any mastery medals earned on that run. */
    solve(id: string, earned: Partial<SavedMedals> = {}): void {
      solved.add(id);
      merge(id, earned);
      save();
    },
    /** Adds medals that arrive later (the Robustness seal runs after Works). */
    award(id: string, earned: Partial<SavedMedals>): void {
      merge(id, earned);
      save();
    },
    medals(id: string): SavedMedals {
      return medals.get(id) ?? { ...NO_MEDALS };
    },
  };
}
