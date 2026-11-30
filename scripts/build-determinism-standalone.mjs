// Builds output/determinism-check.html: ONE self-contained file (physics engine, fixture,
// golden hashes, page script all inlined) that runs the milestone 01 determinism check when
// opened directly from disk (file://) in any browser. No server or network needed, so it can
// be copied to another device for manual cross-browser checks.
import { build } from 'vite';
import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const tmpOut = join(root, 'output/.determinism-build');

await build({
  root,
  base: './',
  logLevel: 'warn',
  configFile: false,
  build: {
    outDir: tmpOut,
    emptyOutDir: true,
    chunkSizeWarningLimit: 10_000,
    rolldownOptions: {
      input: join(root, 'tests/browser/determinism.html'),
      output: { codeSplitting: false },
    },
  },
});

const htmlPath = join(tmpOut, 'tests/browser/determinism.html');
let html = readFileSync(htmlPath, 'utf8');
const assets = join(tmpOut, 'assets');
const jsFiles = readdirSync(assets).filter((f) => f.endsWith('.js'));
if (jsFiles.length !== 1) throw new Error(`expected 1 JS chunk, got ${jsFiles.join(', ')}`);
const js = readFileSync(join(assets, jsFiles[0]), 'utf8').replaceAll('</script', '<\\/script');

const tag = /<script type="module" crossorigin src="[^"]+"><\/script>/;
if (!tag.test(html)) throw new Error('module script tag not found in built HTML');
html = html
  .replace(tag, () => '')
  .replace('</body>', () => `<script type="module">\n${js}\n</script>\n</body>`);

const out = join(root, 'output/determinism-check.html');
writeFileSync(out, html);
rmSync(tmpOut, { recursive: true, force: true });
console.log(`wrote ${out} (${(html.length / 1024 / 1024).toFixed(1)} MB)`);
