// Milestone 09: level progress saved in the browser (injectable storage).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgress } from '../../src/game/progress.ts';
import type { StorageLike } from '../../src/game/device-store.ts';

const ORDER = ['a', 'b', 'c'];
function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

test('unlocks in order and persists', () => {
  const storage = memoryStorage();
  const p = createProgress(storage, ORDER);
  assert.deepEqual(
    ORDER.map((id) => p.state(id)),
    ['unlocked', 'locked', 'locked'],
  );
  p.solve('a');
  assert.deepEqual(
    ORDER.map((id) => p.state(id)),
    ['solved', 'unlocked', 'locked'],
  );
  assert.equal(p.next('a'), 'b');
  assert.equal(p.next('c'), null, 'no level after the last');
  // Another store over the same storage sees the progress (a reload).
  const again = createProgress(storage, ORDER);
  assert.deepEqual(again.solved(), ['a']);
  assert.equal(again.state('b'), 'unlocked');
  // Solving out of order (e.g. via a direct link) still records it.
  again.solve('c');
  assert.deepEqual(again.solved(), ['a', 'c']);
  assert.equal(again.state('c'), 'solved');
});

test('corrupt or blocked storage reads as nothing solved', () => {
  const storage = memoryStorage();
  storage.data.set('crm.progress.v1', '{ nope');
  assert.deepEqual(createProgress(storage, ORDER).solved(), []);
  storage.data.set('crm.progress.v1', JSON.stringify({ solved: ['a', 42, 'zzz'] }));
  assert.deepEqual(createProgress(storage, ORDER).solved(), ['a'], 'unknown ids and junk skipped');
  const broken: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };
  const p = createProgress(broken, ORDER);
  assert.equal(p.state('a'), 'unlocked');
  p.solve('a'); // never throws
  assert.equal(p.state('a'), 'solved', 'kept in memory for this session');
  assert.equal(createProgress(null, ORDER).state('a'), 'unlocked');
});

test('medals', () => {
  const storage = memoryStorage();
  // Old progress (milestone 09, no medals) still loads.
  storage.data.set('crm.progress.v1', JSON.stringify({ solved: ['a'] }));
  const p = createProgress(storage, ORDER);
  assert.deepEqual(p.medals('a'), { elegance: false, spectacle: false, robust: false });
  // Best medals are kept: once earned, a medal stays.
  p.solve('a', { elegance: true, spectacle: false, robust: false });
  p.solve('a', { elegance: false, spectacle: true, robust: false });
  p.award('a', { robust: true });
  assert.deepEqual(p.medals('a'), { elegance: true, spectacle: true, robust: true });
  const again = createProgress(storage, ORDER);
  assert.deepEqual(
    again.medals('a'),
    { elegance: true, spectacle: true, robust: true },
    'survives a reload',
  );
  assert.deepEqual(again.medals('b'), { elegance: false, spectacle: false, robust: false });
});
