// The dev level builder (milestone 06). The editor is the normal Game over an empty level
// whose tray offers every part kind, goals included, without limit. A level being edited is
// loaded as editable parts; export turns them back into a level file (parts renumbered
// 1..n in ID order). Pure logic: no DOM, no three.
import type { PartSpec } from '../sim/parts.ts';
import { PART_KINDS, type PartKind } from '../sim/catalog.ts';
import type { LevelDef, TraySlot } from '../levels/types.ts';
import type { BuildState } from './build-state.ts';

/** Editor tray order: the Garage tray's order first (same hotkeys), then the goals. */
export const EDITOR_KINDS: readonly PartKind[] = [
  'ball',
  'plank',
  'box',
  'domino',
  'golf-ball',
  'ping-pong-ball',
  'bumper',
  'funnel',
  'chute',
  'bell',
  'cup',
];
/** "Unlimited" in the editor tray (the tray shows ∞ from 900 up). */
const EDITOR_COUNT = 999;

/** The level editor's own level; Freestyle (milestone 07) uses it too, under its own name. */
export function editorLevel(id = 'editor', name = 'Level editor'): LevelDef {
  return {
    id,
    name,
    parts: [],
    tray: EDITOR_KINDS.map((kind) => ({ kind, count: EDITOR_COUNT })),
    editor: true,
  };
}

/** The catalog kind a part spec belongs to. Any fixed box (floor, wall, shelf) is a plank. */
export function kindOf(spec: PartSpec): PartKind {
  switch (spec.type) {
    case 'ball':
      return spec.mat === 'golf'
        ? 'golf-ball'
        : spec.mat === 'celluloid'
          ? 'ping-pong-ball'
          : 'ball';
    case 'box':
      return spec.hw === 10 && spec.hh === 100 ? 'domino' : 'box';
    case 'static-box':
      return 'plank';
    default:
      return spec.type;
  }
}

/** Loads a level's parts into the editor's build as editable parts, in ID order. */
export function loadLevel(build: BuildState, level: LevelDef): void {
  for (const spec of [...level.parts].sort((a, b) => a.id - b.id)) {
    build.loadPart(kindOf(spec), spec);
  }
}

export interface LevelMeta {
  id: string;
  name: string;
  tray: readonly TraySlot[];
}

/** The level the editor holds: its parts renumbered 1..n in build-ID order. */
export function exportLevel(build: BuildState, meta: LevelMeta): LevelDef {
  const parts = [...build.parts]
    .sort((a, b) => a.spec.id - b.spec.id)
    .map((p, i) => ({ ...p.spec, id: i + 1 }));
  return { id: meta.id, name: meta.name, parts, tray: meta.tray.map((s) => ({ ...s })) };
}

/** Player-tray kinds the editor's tray table offers (goals are level-only). */
export const PLAYER_KINDS: readonly PartKind[] = EDITOR_KINDS.filter(
  (k) => !PART_KINDS[k].editorOnly,
);
