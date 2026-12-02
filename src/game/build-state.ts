// The player's build: placed parts, tray counts, what's in hand, selection and hover.
// Pure logic (no DOM, no three). All lengths are integer mm and rotations integer degrees,
// so a build serializes exactly. Every edit is validated; refusals carry a reason.
import type { PartSpec } from '../sim/parts.ts';
import { PART_KINDS, type PartKind } from '../sim/catalog.ts';
import type { MaterialId } from '../sim/materials.ts';
import {
  inBoardBounds,
  partsOverlap,
  pointInPart,
  rotateBy,
  snapPosition,
} from '../sim/placement.ts';
import {
  PLAYER_ID_START,
  RESIZE_MIN_HALF_MM,
  RESIZE_STEP_HALF_MM,
  SURFACE_LIFT_MM,
  SURFACE_SNAP_MM,
} from '../sim/constants.ts';
import { isDynamicType } from '../sim/parts.ts';
import type { LevelDef } from '../levels/types.ts';
import type { RefusalReason } from '../core/events.ts';
import type { SpaceQuery } from './space-query.ts';

/** Rooms (milestone 12): one lift step for the part in hand, mm. */
export const LIFT_STEP_MM = 10;
/** Rooms: parts are lowered from this far above the ceiling, mm. */
const DROP_FROM_ABOVE_MM = 1000;

export interface BuildPart {
  kind: PartKind;
  spec: PartSpec;
}

export type Holding =
  /** A new part from the tray (ghost), not yet placed; the tray count drops on placement.
   * Rooms (milestone 12): `yaw` turns it, `lift` raises it above the surface it lands on. */
  | { mode: 'new'; kind: PartKind; rot: number; mat: MaterialId; yaw: number; lift: number }
  /** A placed part being dragged; (dx, dy) — in rooms (dx, dz) — is the grab offset. */
  | {
      mode: 'move';
      id: number;
      kind: PartKind;
      rot: number;
      yaw: number;
      lift: number;
      dx: number;
      dy: number;
      dz: number;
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
  /** Raw cursor on the board, mm (float). In rooms, (x, z) is the point on the floor plan. */
  cursor = { x: 0, y: 0, z: 0 };
  /** Rooms (milestone 12): 3D placement queries. Null on the 2.5D board. */
  query: SpaceQuery | null = null;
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

  /** Materials a kind may use in this level: the kind's list, narrowed by the tray slot. */
  allowedMaterials(kind: PartKind): readonly MaterialId[] {
    const own = PART_KINDS[kind].materials;
    const allow = this.level.tray.find((s) => s.kind === kind)?.materials;
    if (!allow) return own;
    const narrowed = allow.filter((m) => own.includes(m));
    return narrowed.length > 0 ? narrowed : own;
  }

  /** Every part for a run: level parts first (IDs < 1000), then the player's. */
  allParts(): PartSpec[] {
    return [...this.level.parts, ...this.parts.map((p) => p.spec)];
  }

  /** The part in hand at its current snapped position, or null. */
  ghost(): PartSpec | null {
    const h = this.holding;
    if (!h) return null;
    if (this.query) {
      const g = this.snapGrid;
      if (h.mode === 'new') {
        const p = g(this.cursor.x, this.cursor.z);
        const made = PART_KINDS[h.kind].make(-1, p.x, 0, h.rot, h.mat);
        return this.land({ ...made, z: p.z, yaw: h.yaw }, null, h.lift);
      }
      const p = g(this.cursor.x + h.dx, this.cursor.z + h.dz);
      return this.land({ ...h.original, x: p.x, z: p.z, rot: h.rot, yaw: h.yaw }, h.id, h.lift);
    }
    if (h.mode === 'new') {
      const p = snapPosition(this.cursor.x, this.cursor.y, this.snap);
      return this.settle(PART_KINDS[h.kind].make(-1, p.x, p.y, h.rot, h.mat), null);
    }
    const p = snapPosition(this.cursor.x + h.dx, this.cursor.y + h.dy, this.snap);
    return this.settle({ ...h.original, x: p.x, y: p.y, rot: h.rot }, h.id);
  }

  /** Rooms: grid snap on the floor plan (x, z). */
  private snapGrid = (x: number, z: number) => {
    const p = snapPosition(x, z, this.snap);
    return { x: p.x, z: p.y };
  };

  /**
   * Rooms (milestone 12): lower the part straight down onto whatever is under it (the floor, a
   * table, another part), 1 mm clear, then raise it by `lift`. Whole mm, so builds stay exact.
   */
  private land(spec: PartSpec, ignoreId: number | null, lift: number): PartSpec {
    const top = this.level.room!.maxY + DROP_FROM_ABOVE_MM;
    const d = this.query!.dropDistance({ ...spec, y: top }, ignoreId);
    const rest = d === null ? 0 : Math.ceil(top - d) + 1;
    return { ...spec, y: rest + lift };
  }

  /**
   * Surface snap for loose parts (balls, blocks, dominoes): if the part overlaps a surface,
   * lift it out (up to SURFACE_LIFT_MM); otherwise drop it onto a surface up to
   * SURFACE_SNAP_MM below. It then rests touching (gap 0–1 mm) instead of falling onto it.
   * Fixed parts never snap, so ramps can float. Integer mm steps, no trig.
   */
  private settle(spec: PartSpec, ignoreId: number | null): PartSpec {
    if (!isDynamicType(spec.type)) return spec;
    const at = (dy: number) => ({ ...spec, y: spec.y + dy });
    const hits = (dy: number) => this.overlapsAny(at(dy), ignoreId);
    if (hits(0)) {
      for (let up = 1; up <= SURFACE_LIFT_MM; up++) if (!hits(up)) return at(up + 1);
      return spec;
    }
    for (let down = 1; down <= SURFACE_SNAP_MM; down++) {
      if (hits(-down)) return at(-down + 2); // last free step, 1 mm back: touching, not inside
    }
    return spec;
  }

  private overlapsAny(spec: PartSpec, ignoreId: number | null): boolean {
    for (const other of this.level.parts) if (partsOverlap(spec, other)) return true;
    for (const { spec: other } of this.parts) {
      if (other.id !== ignoreId && partsOverlap(spec, other)) return true;
    }
    return false;
  }

  /** Can `spec` sit here? Ignores the part with `ignoreId` (the one being moved/rotated). */
  validity(spec: PartSpec, ignoreId: number | null = null): EditResult {
    if (this.query) {
      const r = this.level.room!;
      const z = spec.z ?? 0;
      if (spec.x < r.minX || spec.x > r.maxX || z < r.minZ || z > r.maxZ)
        return refuse('outOfBounds');
      if (spec.y < 0 || spec.y > r.maxY) return refuse('outOfBounds');
      return this.query.overlaps(spec, ignoreId) ? refuse('overlap') : OK;
    }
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
    if (this.query) {
      // Rooms: (x, y) is the floor-plan point (x, z); the part nearest the top is picked.
      const id = this.query.pick(x, y, PLAYER_ID_START);
      return this.parts.find((p) => p.spec.id === id) ?? null;
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      if (pointInPart(this.parts[i].spec, x, y)) return this.parts[i];
    }
    return null;
  }

  // ---- edits ---------------------------------------------------------------------------

  cursorMove(x: number, y: number, z = 0): void {
    this.cursor = { x, y, z };
    const at = this.query ? this.partAt(x, z) : this.partAt(x, y);
    this.hover = this.holding ? null : (at?.spec.id ?? null);
  }

  setSnap(shiftHeld: boolean): void {
    this.snap = !shiftHeld;
  }

  pick(slot: number): EditResult {
    const def = this.level.tray[slot];
    if (!def || this.trayCount(def.kind) <= 0) return refuse('trayEmpty');
    this.cancel();
    this.holding = {
      mode: 'new',
      kind: def.kind,
      rot: 0,
      mat: this.allowedMaterials(def.kind)[0],
      yaw: 0,
      lift: 0,
    };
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
      // Sticky placement (milestone 08, supersedes feel decision 1): the same kind, rotation
      // and material stay in hand until the slot runs out; the placed part is selected.
      if (this.trayCount(h.kind) <= 0) this.holding = null;
      this.selection = spec.id;
      return OK;
    }
    if (h?.mode === 'move') return OK;
    const hit = this.query
      ? this.partAt(this.cursor.x, this.cursor.z)
      : this.partAt(this.cursor.x, this.cursor.y);
    this.selection = hit?.spec.id ?? null;
    if (hit) {
      const s = hit.spec;
      // Rooms: keep the part's height above the surface it rests on while it is dragged.
      const lift = this.query ? Math.max(0, s.y - this.land(s, s.id, 0).y) : 0;
      this.holding = {
        mode: 'move',
        id: s.id,
        kind: hit.kind,
        rot: s.rot,
        yaw: s.yaw ?? 0,
        lift,
        dx: s.x - this.cursor.x,
        dy: s.y - this.cursor.y,
        dz: (s.z ?? 0) - this.cursor.z,
        original: s,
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

  /**
   * Esc: empty the hand first (keeping the last placed part selected); with an empty hand,
   * clear the selection. A moving part springs back: its spec was never changed.
   */
  cancel(): EditResult {
    if (this.holding) this.holding = null;
    else this.selection = null;
    return OK;
  }

  rotate(delta: number): EditResult {
    // Rooms: Q/E (and fine rotation) turn the part about the vertical; Z/C tilt it.
    if (this.query) return this.turn('yaw', delta);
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

  /** Rooms: tilt (the part's own `rot`) by `delta` degrees. */
  tilt(delta: number): EditResult {
    if (!this.query) return refuse('notInRoom');
    return this.turn('rot', delta);
  }

  /** Rooms: raise or lower the part in hand by one step (never below the surface). */
  lift(dir: 1 | -1): EditResult {
    if (!this.query) return refuse('notInRoom');
    const h = this.holding;
    if (!h) return refuse('nothingSelected');
    h.lift = Math.max(0, h.lift + dir * LIFT_STEP_MM);
    return OK;
  }

  private turn(axis: 'yaw' | 'rot', delta: number): EditResult {
    const h = this.holding;
    if (h) {
      h[axis] = rotateBy(h[axis], delta);
      return OK;
    }
    const part = this.parts.find((p) => p.spec.id === this.selection);
    if (!part) return refuse('nothingSelected');
    const turned = { ...part.spec, [axis]: rotateBy(part.spec[axis] ?? 0, delta) };
    const v = this.validity(turned, turned.id);
    if (v.ok) part.spec = turned;
    return v;
  }

  /** Removes every placed part (the level editor's Load). The tray is not touched. */
  clear(): void {
    this.parts = [];
    this.holding = null;
    this.selection = null;
    this.hover = null;
  }

  /**
   * Adds an existing part (the level editor loading a level, milestone 06). It gets a fresh
   * build ID in load order; the tray is not touched.
   */
  loadPart(kind: PartKind, spec: PartSpec): void {
    this.parts.push({ kind, spec: { ...spec, id: this.nextId++ } });
  }

  /** Editor only: grow or shrink the selected fixed plank (static box) by one step. */
  resize(axis: 'w' | 'h', dir: 1 | -1): EditResult {
    if (!this.level.editor) return refuse('notResizable');
    const part = this.parts.find((p) => p.spec.id === this.selection);
    if (!part) return refuse('nothingSelected');
    const spec = part.spec;
    if (spec.type !== 'static-box') return refuse('notResizable');
    const key = axis === 'w' ? 'hw' : 'hh';
    const size = Math.max(RESIZE_MIN_HALF_MM, spec[key] + dir * RESIZE_STEP_HALF_MM);
    if (size === spec[key]) return refuse('notResizable');
    const resized = { ...spec, [key]: size };
    const v = this.validity(resized, spec.id);
    if (v.ok) part.spec = resized;
    return v;
  }

  /** Cycles the held ghost's or the selected part's material (milestone 04). */
  swapMaterial(dir: 1 | -1): EditResult {
    const h = this.holding;
    const kind =
      h?.mode === 'new'
        ? h.kind
        : this.parts.find((p) => p.spec.id === (h?.mode === 'move' ? h.id : this.selection))?.kind;
    if (!kind) return refuse('nothingSelected');
    const allowed = this.allowedMaterials(kind);
    if (allowed.length <= 1) return refuse('fixedMaterial');
    const next = (cur: MaterialId | undefined) => {
      const i = cur ? allowed.indexOf(cur) : -1;
      return allowed[(((i < 0 ? 0 : i + dir) % allowed.length) + allowed.length) % allowed.length];
    };
    if (h?.mode === 'new') {
      h.mat = next(h.mat);
      return OK;
    }
    // Same geometry, so a material change never affects placement validity.
    const part = this.parts.find(
      (p) => p.spec.id === (h?.mode === 'move' ? h.id : this.selection),
    )!;
    part.spec = { ...part.spec, mat: next(part.spec.mat) };
    if (h?.mode === 'move') h.original = part.spec;
    return OK;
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
