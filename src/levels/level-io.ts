// Level file format (milestone 06): the vibecoding surface. Levels are JSON with a fixed key
// order and one part per line, so they read and diff well and can be edited by hand.
// parseLevel validates everything a level needs and reports readable errors.
import type { PartSpec } from '../sim/parts.ts';
import { isMaterialId } from '../sim/materials.ts';
import { PART_KINDS, type PartKind } from '../sim/catalog.ts';
import type { FocusArea, LevelDef, RoomBounds, TraySlot } from './types.ts';

export type ParseResult = { ok: true; level: LevelDef } | { ok: false; errors: string[] };

export const LEVEL_ID_RE = /^[a-z0-9-]+$/;
export const LEVEL_PART_ID_MAX = 999;

/** Fields each part type needs beyond id/type/x/y/rot, in file order. */
const SIZE_FIELDS: Record<PartSpec['type'], readonly string[]> = {
  ball: ['r'],
  box: ['hw', 'hh'],
  'static-box': ['hw', 'hh'],
  bumper: [],
  funnel: [],
  chute: [],
  bell: [],
  cup: [],
};
const PART_KEYS = ['id', 'type', 'x', 'y', 'rot'] as const;
/** Optional part keys, in file order (`z`, `yaw`, `hd`: 3D rooms, milestone 12). */
const OPTIONAL_KEYS = ['z', 'yaw', 'hd', 'mat', 'density'] as const;
const ROOM_KEYS = ['minX', 'maxX', 'minZ', 'maxZ', 'maxY'] as const;

/** A part with its keys in canonical order (and nothing else). */
function canonicalPart(p: PartSpec): PartSpec {
  const src = p as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of [...PART_KEYS, ...SIZE_FIELDS[p.type], ...OPTIONAL_KEYS]) {
    if (src[k] !== undefined) out[k] = src[k];
  }
  return out as unknown as PartSpec;
}

function canonicalSlot(s: TraySlot): TraySlot {
  return s.materials
    ? { kind: s.kind, count: s.count, materials: [...s.materials] }
    : { kind: s.kind, count: s.count };
}

export function serializeLevel(level: LevelDef): string {
  const line = (v: unknown) => `    ${JSON.stringify(v)}`;
  const parts = level.parts.map((p) => line(canonicalPart(p))).join(',\n');
  const tray = level.tray.map((s) => line(canonicalSlot(s))).join(',\n');
  return [
    '{',
    `  "id": ${JSON.stringify(level.id)},`,
    `  "name": ${JSON.stringify(level.name)},`,
    ...(level.space
      ? [
          `  "space": ${JSON.stringify(level.space)},`,
          ...(level.room
            ? [
                `  "room": ${JSON.stringify(Object.fromEntries(ROOM_KEYS.map((k) => [k, level.room![k]])))},`,
              ]
            : []),
          ...(level.focus
            ? [
                `  "focus": [\n${level.focus
                  .map((f) => line({ name: f.name, x: f.x, y: f.y, z: f.z, size: f.size }))
                  .join(',\n')}\n  ],`,
              ]
            : []),
        ]
      : []),
    `  "parts": [${parts ? `\n${parts}\n  ` : ''}],`,
    `  "tray": [${tray ? `\n${tray}\n  ` : ''}]${level.medals ? ',' : ''}`,
    ...(level.medals
      ? [
          `  "medals": ${JSON.stringify({ elegance: level.medals.elegance, spectacle: level.medals.spectacle })}`,
        ]
      : []),
    '}',
    '',
  ].join('\n');
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

export function parseLevel(input: string | unknown): ParseResult {
  let data: unknown = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch (e) {
      return { ok: false, errors: [`not valid JSON: ${(e as Error).message}`] };
    }
  }
  const errors: string[] = [];
  const obj = (data ?? {}) as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !LEVEL_ID_RE.test(obj.id))
    errors.push(
      `level id must be lowercase letters, digits and dashes (got ${JSON.stringify(obj.id)})`,
    );
  if (typeof obj.name !== 'string' || obj.name.length === 0) errors.push('level name is missing');

  const parts: PartSpec[] = [];
  const seen = new Set<number>();
  if (!Array.isArray(obj.parts)) errors.push('"parts" must be a list');
  for (const [i, raw] of (Array.isArray(obj.parts) ? obj.parts : []).entries()) {
    const p = (raw ?? {}) as Record<string, unknown>;
    const label = `part ${isInt(p.id) ? p.id : `#${i + 1}`}`;
    if (!isInt(p.id) || p.id < 1 || p.id > LEVEL_PART_ID_MAX) {
      errors.push(`part id ${String(p.id)} must be an integer in 1..${LEVEL_PART_ID_MAX}`);
    } else if (seen.has(p.id)) errors.push(`duplicate part id ${p.id}`);
    else seen.add(p.id);
    const type = p.type as PartSpec['type'];
    if (typeof type !== 'string' || !(type in SIZE_FIELDS)) {
      errors.push(`${label}: unknown type "${String(p.type)}"`);
      continue;
    }
    for (const k of [...PART_KEYS.slice(2), ...SIZE_FIELDS[type]]) {
      if (p[k] === undefined) errors.push(`${label}: missing "${k}"`);
      else if (!isInt(p[k])) errors.push(`${label}: "${k}" must be an integer (got ${p[k]})`);
    }
    if (p.mat !== undefined && !isMaterialId(p.mat))
      errors.push(`${label}: unknown material "${String(p.mat)}"`);
    if (p.density !== undefined && (!isInt(p.density) || p.density <= 0))
      errors.push(`${label}: "density" must be a positive integer`);
    for (const k of ['z', 'yaw'] as const)
      if (p[k] !== undefined && !isInt(p[k])) errors.push(`${label}: "${k}" must be an integer`);
    if (p.hd !== undefined && (!isInt(p.hd) || p.hd <= 0))
      errors.push(`${label}: "hd" must be a positive integer`);
    const extra = Object.keys(p).filter(
      (k) => ![...PART_KEYS, ...SIZE_FIELDS[type], ...OPTIONAL_KEYS].includes(k as never),
    );
    if (extra.length) errors.push(`${label}: unknown field(s) ${extra.join(', ')}`);
    parts.push(canonicalPart(p as unknown as PartSpec));
  }

  const tray: TraySlot[] = [];
  if (!Array.isArray(obj.tray)) errors.push('"tray" must be a list');
  for (const raw of Array.isArray(obj.tray) ? obj.tray : []) {
    const s = (raw ?? {}) as Record<string, unknown>;
    const kind = s.kind as PartKind;
    if (typeof kind !== 'string' || !(kind in PART_KINDS)) {
      errors.push(`tray: unknown kind "${String(s.kind)}"`);
      continue;
    }
    if (!isInt(s.count) || s.count < 0) errors.push(`tray ${kind}: count must be an integer ≥ 0`);
    if (s.materials !== undefined) {
      const allowed = PART_KINDS[kind].materials as readonly string[];
      if (!Array.isArray(s.materials) || s.materials.length === 0)
        errors.push(`tray ${kind}: materials must be a non-empty list`);
      else
        for (const m of s.materials)
          if (!allowed.includes(m as string))
            errors.push(
              `tray ${kind}: a ${kind} cannot use "${String(m)}" (allowed: ${allowed.join(', ')})`,
            );
    }
    tray.push(canonicalSlot(s as unknown as TraySlot));
  }

  let medals: LevelDef['medals'];
  if (obj.medals !== undefined) {
    const m = (obj.medals ?? {}) as Record<string, unknown>;
    if (!isInt(m.elegance) || m.elegance <= 0 || !isInt(m.spectacle) || m.spectacle <= 0)
      errors.push('medals: "elegance" and "spectacle" must be positive integers');
    else medals = { elegance: m.elegance, spectacle: m.spectacle };
  }

  // Rooms (milestone 12): space, room bounds and focus areas.
  let room: RoomBounds | undefined;
  let focus: FocusArea[] | undefined;
  if (obj.space !== undefined && obj.space !== '3d')
    errors.push(`space must be "3d" or absent (got ${JSON.stringify(obj.space)})`);
  if (obj.room !== undefined) {
    const r = (obj.room ?? {}) as Record<string, unknown>;
    if (!ROOM_KEYS.every((k) => isInt(r[k])))
      errors.push(`room: ${ROOM_KEYS.join(', ')} must be integers`);
    else if (
      (r.minX as number) >= (r.maxX as number) ||
      (r.minZ as number) >= (r.maxZ as number) ||
      (r.maxY as number) <= 0
    )
      errors.push('room: min must be below max, and maxY above 0');
    else room = Object.fromEntries(ROOM_KEYS.map((k) => [k, r[k]])) as unknown as RoomBounds;
  }
  if (obj.focus !== undefined) {
    if (!Array.isArray(obj.focus) || obj.focus.length === 0)
      errors.push('focus must be a non-empty list');
    else {
      focus = [];
      for (const [i, raw] of obj.focus.entries()) {
        const f = (raw ?? {}) as Record<string, unknown>;
        if (typeof f.name !== 'string' || f.name.length === 0)
          errors.push(`focus #${i + 1}: name is missing`);
        else if (!['x', 'y', 'z', 'size'].every((k) => isInt(f[k])) || (f.size as number) <= 0)
          errors.push(`focus "${f.name}": x, y, z and a positive size must be integers`);
        else
          focus.push({
            name: f.name,
            x: f.x as number,
            y: f.y as number,
            z: f.z as number,
            size: f.size as number,
          });
      }
    }
  }
  if (obj.space === '3d' && !obj.room) errors.push('room: a 3D level needs room bounds');

  if (errors.length) return { ok: false, errors };
  // Key order matches the file, so parse → serialize is stable.
  const level: LevelDef = {
    id: obj.id as string,
    name: obj.name as string,
    ...(obj.space === '3d' ? { space: '3d' as const } : {}),
    ...(room ? { room } : {}),
    ...(focus ? { focus } : {}),
    parts,
    tray,
  };
  if (medals) level.medals = medals;
  return { ok: true, level };
}
