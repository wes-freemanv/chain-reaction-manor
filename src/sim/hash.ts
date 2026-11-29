// State hashing for determinism checks: SHA-256 of world.takeSnapshot() at checkpoint steps.
// WebCrypto is available in Node and in browsers (localhost counts as a secure context).
import type { Sim } from './sim.ts';

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Hashes of every captured snapshot, keyed by step count, in ascending step order. */
export async function checkpointHashes(sim: Sim): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const step of [...sim.snapshots.keys()].sort((a, b) => a - b)) {
    out[step] = await sha256Hex(sim.snapshots.get(step)!);
  }
  return out;
}
