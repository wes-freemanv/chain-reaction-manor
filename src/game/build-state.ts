import type { PartSpec } from '../sim/parts.ts';
import type { PartKind } from '../sim/catalog.ts';
import type { LevelDef } from '../levels/types.ts';
import type { RefusalReason } from '../core/events.ts';

export interface BuildPart {
  kind: PartKind;
  spec: PartSpec;
}
export type Holding =
  | { mode: 'new'; kind: PartKind; rot: number }
  | {
      mode: 'move';
      id: number;
      kind: PartKind;
      rot: number;
      dx: number;
      dy: number;
      original: PartSpec;
    };
export type EditResult = { ok: true } | { ok: false; reason: RefusalReason };

export class BuildState {
  parts: BuildPart[] = [];
  holding: Holding | null = null;
  selection: number | null = null;
  hover: number | null = null;
  readonly level: LevelDef;
  constructor(level: LevelDef) {
    this.level = level;
  }
  trayCount(_kind: PartKind): number {
    throw new Error('not implemented');
  }
}
