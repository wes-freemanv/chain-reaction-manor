// Magnetic gamepad cursor (milestone 03). While the stick moves the cursor, a nearby attach
// point (a part's centre or a plank's end) pulls it closer. The pull falls off with distance,
// and it is never longer than the stick's own step, so it helps without fighting the player.
// A resting stick is never moved.

export const SNAP_RADIUS_MM = 120;
/** Fraction of the gap closed per step at zero distance (before the stick-length cap). */
const PULL = 0.5;

export interface Pt {
  x: number;
  y: number;
}

export function softSnap(
  cursor: Pt,
  delta: Pt,
  points: readonly Pt[],
  radius = SNAP_RADIUS_MM,
): Pt {
  const next = { x: cursor.x + delta.x, y: cursor.y + delta.y };
  const step = Math.sqrt(delta.x * delta.x + delta.y * delta.y);
  if (step === 0) return next;
  let best: Pt | null = null;
  let bestD = radius;
  for (const p of points) {
    const d = Math.sqrt((p.x - next.x) ** 2 + (p.y - next.y) ** 2);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best || bestD === 0) return next;
  const strength = PULL * (1 - bestD / radius);
  let px = (best.x - next.x) * strength;
  let py = (best.y - next.y) * strength;
  const pull = Math.sqrt(px * px + py * py);
  if (pull > step) {
    px *= step / pull;
    py *= step / pull;
  }
  return { x: next.x + px, y: next.y + py };
}
