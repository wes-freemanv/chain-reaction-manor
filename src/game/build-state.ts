// The player's build: placed parts, tray counts, what's in hand, selection and hover.
// Pure logic (no DOM, no three). All lengths are integer mm and rotations integer degrees,
// so a build serializes exactly. Every edit is validated; refusals carry a reason.
import type { PartSpec } from '../sim/parts.ts';
import { PART_KINDS, type PartKind } from '../sim/catalog.ts';
import {
  inBoardBounds,
  partsOverlap,
  pointInPart,
  rotateBy,
  snapPosition,
} from '../sim/placement.ts';
import { PLAYER_ID_START } from '../sim/constants.ts';
import type { LevelDef } from '../levels/types.ts';
import type { RefusalReason } from '../core/events.ts';

export interface BuildPart {
  kind: PartKind;
  spec: PartSpec;
}

export type Holding =
  /** A new part from the tray (ghost), not yet placed; the tray count drops on placement. */
  | { mode: 'new'; kind: PartKind; rot: number }
  /** A placed part being dragged; (dx, dy) is the grab offset from the cursor. */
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

const OK: EditResult = { ok: true };
const refuse = (reason: RefusalReason): EditResult => ({ ok: false, reason });

export class BuildState {
  readonly level: LevelDef;
  parts: BuildPart[] = [];
  holding: Holding | null = null;
  selection: number | null = null;
  hover: number | null = null;
  /** Raw cursor on the board, mm (float). */
  cursor = { x: 0, y: 0 };
  /** Grid snap on unless Shift is held (feel decision 2). */
  snap = true;
  private nextId = PLAYER_ID_START;
  private tray: Map<PartKind, number>;

  constructor(level: LevelDef) {
    this.level = level;
    this.tray = new Map(level.tray.map((s) => [s.kind, s.count]));
  }

  // ---- queries -------------------------------------------------------------------------

  trayCount(kind: PartKind): number {
    return this.tray.get(kind) ?? 0;
  }

  traySlots(): { kind: PartKind; count: number }[] {
    return this.level.tray.map((s) => ({ kind: s.kind, count: this.trayCount(s.kind) }));
  }

  /** Every part for a run: level parts first (IDs < 1000), then the player's. */
  allParts(): PartSpec[] {
    return [...this.level.parts, ...this.parts.map((p) => p.spec)];
  }

  /** The part in hand at its current snapped position, or null. */
  ghost(): PartSpec | null {
    const h = this.holding;
    if (!h) return null;
    if (h.mode === 'new') {
      const p = snapPosition(this.cursor.x, this.cursor.y, this.snap);
      return PART_KINDS[h.kind].make(-1, p.x, p.y, h.rot);
    }
    const p = snapPosition(this.cursor.x + h.dx, this.cursor.y + h.dy, this.snap);
    return { ...h.original, x: p.x, y: p.y, rot: h.rot };
  }

  /** Can `spec` sit here? Ignores the part with `ignoreId` (the one being moved/rotated). */
  validity(spec: PartSpec, ignoreId: number | null = null): EditResult {
    if (!inBoardBounds(spec)) return refuse('outOfBounds');
    for (const other of this.level.parts) if (partsOverlap(spec, other)) return refuse('overlap');
    for (const { spec: other } of this.parts) {
      if (other.id !== ignoreId && partsOverlap(spec, other)) return refuse('overlap');
    }
    return OK;
  }

  ghostValid(): boolean {
    const g = this.ghost();
    if (!g) return false;
    return this.validity(g, this.holding?.mode === 'move' ? this.holding.id : null).ok;
  }

  /** Topmost player part under the raw cursor. Level parts are not grabbable. */
  partAt(x: number, y: number): BuildPart | null {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      if (pointInPart(this.parts[i].spec, x, y)) return this.parts[i];
    }
    return null;
  }

  // ---- edits ---------------------------------------------------------------------------

  cursorMove(x: number, y: number): void {
    this.cursor = { x, y };
    this.hover = this.holding ? null : (this.partAt(x, y)?.spec.id ?? null);
  }

  setSnap(shiftHeld: boolean): void {
    this.snap = !shiftHeld;
  }

  pick(slot: number): EditResult {
    const def = this.level.tray[slot];
    if (!def || this.trayCount(def.kind) <= 0) return refuse('trayEmpty');
    this.cancel();
    this.holding = { mode: 'new', kind: def.kind, rot: 0 };
    this.hover = null;
    return OK;
  }

  /** Primary press: place the held new part, or grab the part under the cursor. */
  press(): EditResult {
    const h = this.holding;
    if (h?.mode === 'new') {
      const ghost = this.ghost()!;
      const v = this.validity(ghost);
      if (!v.ok) return v; // refused: the part stays in hand (feel decision 4)
      const spec = { ...ghost, id: this.nextId++ };
      this.parts.push({ kind: h.kind, spec });
      this.tray.set(h.kind, this.trayCount(h.kind) - 1);
      this.holding = null; // empty hand after placing (feel decision 1)
      this.selection = spec.id;
      return OK;
    }
    if (h?.mode === 'move') return OK;
    const hit = this.partAt(this.cursor.x, this.cursor.y);
    this.selection = hit?.spec.id ?? null;
    if (hit) {
      this.holding = {
        mode: 'move',
        id: hit.spec.id,
        kind: hit.kind,
        rot: hit.spec.rot,
        dx: hit.spec.x - this.cursor.x,
        dy: hit.spec.y - this.cursor.y,
        original: hit.spec,
      };
      this.hover = null;
    }
    return OK;
  }

  /** Primary release: drop a dragged part, or spring it back if the spot is invalid. */
  release(): EditResult {
    const h = this.holding;
    if (h?.mode !== 'move') return OK;
    const ghost = this.ghost()!;
    const v = this.validity(ghost, h.id);
    this.holding = null;
    if (!v.ok) return v; // springs back: the part's spec was never changed (feel decision 5)
    const part = this.parts.find((p) => p.spec.id === h.id)!;
    part.spec = ghost;
    return OK;
  }

  cancel(): EditResult {
    this.holding = null; // a moving part springs back: its spec was never changed
    this.selection = null;
    return OK;
  }

  rotate(delta: number): EditResult {
    const h = this.holding;
    if (h) {
      h.rot = rotateBy(h.rot, delta); // ghost: always rotates; its tint shows validity
      return OK;
    }
    const part = this.parts.find((p) => p.spec.id === this.selection);
    if (!part) return refuse('nothingSelected');
    const rotated = { ...part.spec, rot: rotateBy(part.spec.rot, delta) };
    const v = this.validity(rotated, rotated.id);
    if (v.ok) part.spec = rotated;
    return v;
  }

  delete(): EditResult {
    const h = this.holding;
    if (h?.mode === 'new') {
      this.holding = null;
      return OK;
    }
    const id = h?.mode === 'move' ? h.id : this.selection;
    const index = this.parts.findIndex((p) => p.spec.id === id);
    if (index < 0) return refuse('nothingSelected');
    const [removed] = this.parts.splice(index, 1);
    this.tray.set(removed.kind, this.trayCount(removed.kind) + 1);
    this.holding = null;
    this.selection = null;
    return OK;
  }
}
