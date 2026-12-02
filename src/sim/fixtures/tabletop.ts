// 3D golden fixture (milestone 12): the room-test room (floor, table, shelf with a ball, bell)
// plus a ramp running front to back on the table, a ball on its high end and a domino at the
// table's back edge. Checkpoint hashes are pinned in tests/golden/tabletop.json.
import type { PartSpec } from '../parts.ts';

/** Height of the room-test table top, mm. */
export const TABLE_TOP_MM = 740;

const wood = (
  id: number,
  x: number,
  y: number,
  z: number,
  hw: number,
  hh: number,
  hd: number,
  rot = 0,
): PartSpec => ({ id, type: 'static-box', x, y, z, rot, hw, hh, hd, mat: 'wood' });

const legs: PartSpec[] = [
  [-760, -460],
  [760, -460],
  [-760, 460],
  [760, 460],
].map(([x, z], i) => wood(3 + i, x, 350, z, 25, 350, 25));

/** The room-test room's walls. */
export const ROOM_TEST_BOUNDS = { minX: -2000, maxX: 2000, minZ: -1500, maxZ: 1500, maxY: 2500 };

/** The room-test level's own parts. */
export const ROOM_TEST_PARTS: readonly PartSpec[] = [
  wood(1, 0, -50, 0, 2000, 50, 1500), // floor
  wood(2, 0, TABLE_TOP_MM - 20, 0, 800, 20, 500), // table top
  ...legs,
  // A shelf on the back wall, tipped 3° so its ball rolls off toward the table's back edge.
  wood(7, -500, 1100, -450, 350, 15, 150, 357),
  { id: 8, type: 'bell', x: 600, y: TABLE_TOP_MM + 91, z: 300, rot: 0 },
  { id: 10, type: 'ball', x: -780, y: 1175, z: -450, rot: 0, r: 40, mat: 'steel' },
];

export const TABLETOP: readonly PartSpec[] = [
  ...ROOM_TEST_PARTS,
  {
    id: 1000,
    type: 'static-box',
    x: 0,
    y: 860,
    z: 0,
    yaw: 90,
    rot: 345,
    hw: 400,
    hh: 15,
    mat: 'wood',
  },
  { id: 1001, type: 'ball', x: 0, y: 995, z: 300, rot: 0, r: 40, mat: 'steel' },
  {
    id: 1002,
    type: 'box',
    x: 0,
    y: 841,
    z: -450,
    yaw: 90,
    rot: 0,
    hw: 10,
    hh: 100,
    mat: 'wood',
    density: 160,
  },
];
