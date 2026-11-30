// Milestone 06: the level file format is the vibecoding surface. Readable, exact, validated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parseLevel, serializeLevel } from '../../src/levels/level-io.ts';
import { GARAGE_TEST } from '../../src/levels/garage-test.ts';
import { MATERIAL_LAB } from '../../src/levels/material-lab.ts';
import { EVERY_TYPE } from '../helpers/levels.ts';

const ok = (text: string) => {
  const r = parseLevel(text);
  assert.ok(r.ok, r.ok ? '' : r.errors.join('; '));
  return r.level;
};

test('round trip', () => {
  for (const level of [GARAGE_TEST, MATERIAL_LAB, EVERY_TYPE]) {
    const text = serializeLevel(level);
    assert.deepEqual(ok(text), {
      id: level.id,
      name: level.name,
      parts: level.parts,
      tray: level.tray,
    });
    assert.equal(serializeLevel(ok(text)), text, 'serialization is stable');
  }
  // Readable: one part per line.
  const lines = serializeLevel(EVERY_TYPE).split('\n');
  assert.equal(lines.filter((l) => l.includes('"type":')).length, EVERY_TYPE.parts.length);
});

test('validation', () => {
  const base = JSON.parse(serializeLevel(EVERY_TYPE));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests deliberately corrupt the level
  const bad = (mutate: (l: any) => void, expect: RegExp) => {
    const l = structuredClone(base);
    mutate(l);
    const r = parseLevel(JSON.stringify(l));
    assert.equal(r.ok, false, `should reject: ${expect}`);
    assert.ok(!r.ok && r.errors.some((e) => expect.test(e)), `${expect} in ${!r.ok && r.errors}`);
  };
  bad((l) => (l.id = 'Bad Id/..'), /level id/i);
  bad((l) => (l.parts[1].id = 1), /duplicate part id 1/i);
  bad((l) => (l.parts[1].id = 1000), /part id 1000.*1\.\.999/i);
  bad((l) => (l.parts[1].x = 1.5), /part 2.*x.*integer/i);
  bad((l) => (l.parts[1].type = 'rocket'), /part 2.*unknown type "rocket"/i);
  bad((l) => delete l.parts[1].r, /part 2.*missing "r"/i);
  bad((l) => (l.parts[1].mat = 'cheese'), /part 2.*unknown material "cheese"/i);
  bad((l) => (l.tray[0].kind = 'rocket'), /tray.*unknown kind "rocket"/i);
  bad((l) => (l.tray[0].materials = ['ice']), /tray.*ball.*cannot use "ice"/i);
  bad((l) => (l.tray[0].count = -1), /tray.*count/i);
  assert.equal(parseLevel('{ not json').ok, false);
});

test('committed level files parse', () => {
  const dir = new URL('../../src/levels/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.level.json'));
  assert.ok(files.length >= 1, 'at least one authored level file');
  for (const f of files) {
    const r = parseLevel(readFileSync(new URL(f, dir), 'utf8'));
    assert.ok(r.ok, `${f}: ${r.ok ? '' : r.errors.join('; ')}`);
    assert.equal(`${r.ok && r.level.id}.level.json`, f, 'file name matches the level id');
  }
});
