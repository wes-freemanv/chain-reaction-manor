// Vite config. The only addition is the dev-only level-save endpoint for the level editor
// (milestone 06): POST /__levels/save writes a validated level to src/levels/<id>.level.json.
// It is registered only by the dev server (apply: 'serve'); production builds never have it.
import { defineConfig, type Plugin } from 'vite';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseLevel, serializeLevel } from './src/levels/level-io.ts';

const LEVELS_DIR = fileURLToPath(new URL('./src/levels/', import.meta.url));
const MAX_BODY_BYTES = 512 * 1024;

function levelSavePlugin(): Plugin {
  return {
    name: 'crm-level-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__levels/save', (req, res) => {
        const reply = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(body));
        };
        if (req.method !== 'POST') return reply(405, { ok: false, errors: ['POST only'] });
        let size = 0;
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => {
          size += c.length;
          if (size <= MAX_BODY_BYTES) chunks.push(c);
        });
        req.on('end', () => {
          if (size > MAX_BODY_BYTES) return reply(413, { ok: false, errors: ['level too large'] });
          const r = parseLevel(Buffer.concat(chunks).toString('utf8'));
          if (!r.ok) return reply(400, r);
          // The id regex (a-z, 0-9, dash) keeps the path inside src/levels/.
          const file = `${r.level.id}.level.json`;
          writeFileSync(LEVELS_DIR + file, serializeLevel(r.level));
          reply(200, { ok: true, file: `src/levels/${file}` });
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [levelSavePlugin()],
});
