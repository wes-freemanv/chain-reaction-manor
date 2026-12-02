// The 3D test room (milestone 12): a floor, a table with legs, a shelf on the back wall with a
// ball that rolls off it, and a bell on the table. Building happens from above; the first real
// room comes with room goals (next milestone). Parts live with the 3D golden fixture.
import { ROOM_TEST_BOUNDS, ROOM_TEST_PARTS, TABLE_TOP_MM } from '../sim/fixtures/tabletop.ts';
import type { LevelDef } from './types.ts';

export { TABLE_TOP_MM };

export const ROOM_TEST: LevelDef = {
  id: 'room-test',
  name: 'Room test: table and shelf (3D)',
  space: '3d',
  room: ROOM_TEST_BOUNDS,
  focus: [
    { name: 'Whole room', x: 0, y: 400, z: 0, size: 3200 },
    { name: 'Table', x: 0, y: TABLE_TOP_MM, z: 0, size: 1800 },
    { name: 'Shelf', x: -500, y: 1115, z: -450, size: 1000 },
  ],
  parts: ROOM_TEST_PARTS,
  tray: [
    { kind: 'ball', count: 3 },
    { kind: 'plank', count: 4 },
    { kind: 'box', count: 4 },
    { kind: 'domino', count: 8 },
  ],
};
