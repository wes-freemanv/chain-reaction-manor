import type { PartSpec } from '../sim/parts.ts';
import type { PartKind } from '../sim/catalog.ts';

export interface TraySlot {
  kind: PartKind;
  count: number;
}

export interface LevelDef {
  id: string;
  name: string;
  /** Fixed level parts (IDs 1..999). Not editable by the player. */
  parts: readonly PartSpec[];
  /** Tray contents in hotkey order (slot 0 = key 1). */
  tray: readonly TraySlot[];
  /** Golden checkpoint hashes, for fixture levels whose runs are pinned by tests. */
  golden?: Readonly<Record<string, string>>;
}
