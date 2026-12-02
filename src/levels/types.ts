import type { PartSpec } from '../sim/parts.ts';
import type { PartKind } from '../sim/catalog.ts';
import type { MaterialId } from '../sim/materials.ts';

export interface TraySlot {
  kind: PartKind;
  count: number;
  /** Optional allowlist narrowing the kind's materials for this level (first = default). */
  materials?: readonly MaterialId[];
}

import type { RoomBounds } from '../sim/build-world.ts';
export type { RoomBounds };

/** A named spot the build camera can jump to (milestone 12): centre and framed size, mm. */
export interface FocusArea {
  name: string;
  x: number;
  y: number;
  z: number;
  size: number;
}

export interface LevelDef {
  id: string;
  name: string;
  /** Fixed level parts (IDs 1..999). Not editable by the player. */
  parts: readonly PartSpec[];
  /** Tray contents in hotkey order (slot 0 = key 1). */
  tray: readonly TraySlot[];
  /** Medal targets (milestone 10): Elegance budget and Spectacle threshold. */
  medals?: { elegance: number; spectacle: number };
  /** The level editor's own level (milestone 06): unlimited tray, resize enabled. */
  editor?: boolean;
  /** '3d' = a room with full 3D physics (milestone 12, ADR-0003). Absent = 2.5D board. */
  space?: '3d';
  /** Room bounds (3D levels). */
  room?: RoomBounds;
  /** Build-camera focus areas (3D levels); the first is the starting view. */
  focus?: readonly FocusArea[];
  /** Golden checkpoint hashes, for fixture levels whose runs are pinned by tests. */
  golden?: Readonly<Record<string, string>>;
}
