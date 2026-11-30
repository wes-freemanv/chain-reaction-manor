// Share codes (milestone 07): a whole device as one short text string a player can paste
// anywhere. Format: "CRM1." + base64url(deflate-raw(compact level JSON)). Decoding validates
// with parseLevel, so a damaged or tampered code is refused with a readable message.
import { parseLevel, type ParseResult } from './level-io.ts';
import type { LevelDef } from './types.ts';

export const SHARE_PREFIX = 'CRM1.';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function encodeShareCode(level: LevelDef): Promise<string> {
  const json = JSON.stringify({
    id: level.id,
    name: level.name,
    parts: level.parts,
    tray: level.tray,
  });
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return SHARE_PREFIX + toBase64Url(packed);
}

export async function decodeShareCode(code: string): Promise<ParseResult> {
  const clean = code.replace(/\s+/g, '');
  if (!clean.startsWith(SHARE_PREFIX))
    return {
      ok: false,
      errors: [`That isn't a share code: share codes start with ${SHARE_PREFIX}`],
    };
  const body = clean.slice(SHARE_PREFIX.length);
  let json: string;
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(body)) throw new Error('bad characters');
    const bytes = await pipe(fromBase64Url(body), new DecompressionStream('deflate-raw'));
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, errors: ['That share code is damaged: check it was copied in full'] };
  }
  return parseLevel(json);
}
