// Soft-snap targets for the gamepad cursor (milestone 03): every part's centre, and both
// ends of every box (plank ends are where ramps join). Presentation-side helper over the
// deterministic shape data; it never feeds the sim.
import type { PartSpec } from '../sim/parts.ts';
import { worldShapes } from '../sim/shapes.ts';
import { angleEntry } from '../sim/angles.ts';
import type { Pt } from './soft-snap.ts';

export function attachPoints(parts: readonly PartSpec[], ignoreId: number | null): Pt[] {
  const out: Pt[] = [];
  for (const p of parts) {
    if (p.id === ignoreId) continue;
    out.push({ x: p.x, y: p.y });
    if (p.type !== 'static-box' && p.type !== 'box') continue;
    for (const s of worldShapes(p)) {
      if (s.kind !== 'box' || s.hw < 100) continue; // ends of long boxes only
      const { cos, sin } = angleEntry(s.rot);
      out.push({ x: s.x + s.hw * cos, y: s.y + s.hw * sin });
      out.push({ x: s.x - s.hw * cos, y: s.y - s.hw * sin });
    }
  }
  return out;
}
