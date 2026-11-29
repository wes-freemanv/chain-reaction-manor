import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: new URL('../..', import.meta.url).pathname });
const SIM_FILE = 'src/sim/__lint_fixture__.ts';

async function ruleIds(code: string, filePath = SIM_FILE) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((m) => m.ruleId);
}

test('sim determinism rules fire', async () => {
  assert.ok(
    (await ruleIds('export const r = Math.random();\n')).includes('no-restricted-properties'),
  );
  assert.ok(
    (await ruleIds('export const s = Math.sin(1);\n')).includes('no-restricted-properties'),
  );
  assert.ok((await ruleIds('export const t = Date.now();\n')).includes('no-restricted-globals'));
  assert.ok((await ruleIds('export const p = 2 ** 0.5;\n')).includes('no-restricted-syntax'));
  assert.ok(
    (await ruleIds("import * as THREE from 'three';\nexport const v = THREE.REVISION;\n")).includes(
      'no-restricted-imports',
    ),
  );
  // Exactly-specified Math stays allowed.
  assert.deepEqual(await ruleIds('export const q = Math.sqrt(2) + Math.floor(1.5);\n'), []);
  // The rules only apply inside sim/.
  assert.deepEqual(await ruleIds('export const r = Math.random();\n', 'src/render/x.ts'), []);
});

test('real src/sim passes lint', async () => {
  const results = await eslint.lintFiles(['src/sim/**/*.ts']);
  const errors = results.flatMap((r) => r.messages.map((m) => `${r.filePath}: ${m.message}`));
  assert.deepEqual(errors, []);
});
