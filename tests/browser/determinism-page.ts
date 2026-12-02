// Runs the milestone 01 fixture in the browser with the exact sim code the game uses.
// - Automated: scripts/determinism-browser.mjs calls window.runDeterminism().
// - Manual: open this page in any browser; it runs on load and shows a ✓/✗ verdict
//   against tests/golden/domino-run.json.
import { initRapier } from '../../src/sim/physics.ts';
import { createSim } from '../../src/sim/sim.ts';
import { checkpointHashes } from '../../src/sim/hash.ts';
import { DOMINO_RUN } from '../../src/sim/fixtures/domino-run.ts';
import { sha256HexSync } from './sha256.ts';
import golden from '../golden/domino-run.json';
import tabletopGolden from '../golden/tabletop.json';
import { ROOM_TEST_BOUNDS, TABLETOP } from '../../src/sim/fixtures/tabletop.ts';

interface RunResult {
  rapier: string;
  hashes: Record<string, string>;
  /** The 3D room fixture (milestone 12). */
  tabletop: Record<string, string>;
  hashImpl: 'webcrypto' | 'pure-js';
}

declare global {
  interface Window {
    runDeterminism?: () => Promise<RunResult>;
  }
}

// WebCrypto exists only in secure contexts (https or localhost). On a LAN URL fall back to
// the pure-JS SHA-256, which is verified to match it byte for byte.
const webcrypto = () => !!globalThis.crypto?.subtle;

async function hashesOf(sim: ReturnType<typeof createSim>): Promise<Record<string, string>> {
  while (sim.stepCount < 1200) sim.step();
  const hashes: Record<string, string> = webcrypto() ? await checkpointHashes(sim) : {};
  if (!webcrypto()) for (const [step, bytes] of sim.snapshots) hashes[step] = sha256HexSync(bytes);
  sim.dispose();
  return hashes;
}

async function run(): Promise<RunResult> {
  const R = await initRapier();
  const checkpoints = Object.keys(golden.hashes).map(Number);
  const hashes = await hashesOf(createSim(R, DOMINO_RUN, { checkpoints }));
  const tabletop = await hashesOf(
    createSim(R, TABLETOP, { space: '3d', room: ROOM_TEST_BOUNDS, checkpoints }),
  );
  return { rapier: R.version(), hashes, tabletop, hashImpl: webcrypto() ? 'webcrypto' : 'pure-js' };
}

window.runDeterminism = run;

function show(result: RunResult) {
  const rows = [
    ...Object.entries(golden.hashes).map(([step, want]) => ({
      step,
      want,
      got: result.hashes[step],
    })),
    ...Object.entries(tabletopGolden.hashes).map(([step, want]) => ({
      step: `3D ${step}`,
      want,
      got: result.tabletop[step],
    })),
  ].map((r) => ({ ...r, ok: r.got === r.want }));
  const pass = result.rapier === golden.rapier && rows.every((r) => r.ok);
  const out = document.querySelector('#result')!;
  out.innerHTML = '';
  const verdict = document.createElement('h1');
  verdict.textContent = pass ? '✓ PASS: matches golden hash' : '✗ FAIL: diverges from golden';
  verdict.style.color = pass ? '#2e7d32' : '#c62828';
  const detail = document.createElement('pre');
  detail.textContent = [
    `browser: ${navigator.userAgent}`,
    `rapier:  ${result.rapier} (golden ${golden.rapier})`,
    `hash:    ${result.hashImpl}`,
    ...rows.map((r) => `step ${r.step.padStart(4)}: ${r.ok ? '✓' : '✗'} ${r.got}`),
  ].join('\n');
  out.append(verdict, detail);
}

run().then(show, (err) => {
  document.querySelector('#result')!.textContent = `✗ ERROR: ${err}`;
  console.error(err);
});
