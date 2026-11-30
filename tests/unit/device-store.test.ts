// Milestone 07: Freestyle devices saved in the browser (injectable storage).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDeviceStore, type StorageLike } from '../../src/game/device-store.ts';
import type { LevelDef } from '../../src/levels/types.ts';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}
const level = (n: number): LevelDef => ({
  id: 'x',
  name: 'x',
  parts: [{ id: 1, type: 'ball', x: n, y: 100, rot: 0, r: 40, mat: 'wood' }],
  tray: [],
});

test('save, list, load, overwrite, delete', () => {
  const storage = memoryStorage();
  const store = createDeviceStore(storage);
  assert.deepEqual(store.list(), []);
  assert.equal(store.save('My machine', level(1), 1000).ok, true);
  assert.equal(store.save('Domino run!', level(2), 2000).ok, true);
  assert.deepEqual(
    store.list().map((d) => d.name),
    ['Domino run!', 'My machine'],
    'newest first',
  );
  const loaded = store.load('My machine')!;
  assert.equal(loaded.parts[0].x, 1);
  assert.equal(loaded.name, 'My machine');
  assert.match(loaded.id, /^[a-z0-9-]+$/, 'device ids are valid level ids');

  // Saving under the same name replaces it (and moves it to the top).
  store.save('My machine', level(3), 3000);
  assert.equal(store.list().length, 2);
  assert.equal(store.list()[0].name, 'My machine');
  assert.equal(store.load('My machine')!.parts[0].x, 3);

  // A fresh store over the same storage sees the same devices.
  assert.equal(createDeviceStore(storage).list().length, 2);

  assert.equal(store.remove('Domino run!'), true);
  assert.deepEqual(
    store.list().map((d) => d.name),
    ['My machine'],
  );
  assert.equal(store.save('   ', level(1), 1).ok, false, 'a name is required');
});

test('corrupt or unavailable storage never breaks the game', () => {
  const storage = memoryStorage();
  storage.data.set('crm.devices.v1', '{ not json');
  assert.deepEqual(createDeviceStore(storage).list(), [], 'unparsable store reads as empty');

  storage.data.set(
    'crm.devices.v1',
    JSON.stringify([
      { name: 'good', savedAt: 1, level: level(5) },
      { name: 'bad', savedAt: 2, level: { id: 'bad', parts: 'nope' } },
    ]),
  );
  assert.deepEqual(
    createDeviceStore(storage)
      .list()
      .map((d) => d.name),
    ['good'],
    'entries that no longer parse are skipped',
  );

  const broken: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };
  const store = createDeviceStore(broken);
  assert.deepEqual(store.list(), []);
  const r = store.save('x', level(1), 1);
  assert.equal(r.ok, false);
  assert.ok(!r.ok && /could not save/i.test(r.error));
  assert.deepEqual(createDeviceStore(null).list(), [], 'no storage at all');
});
