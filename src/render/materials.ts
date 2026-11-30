// Material looks (milestone 04). Each material must read at a glance: colour, roughness,
// metalness, and translucency for ice. Presentation only; physics lives in sim/materials.ts.
import type { MaterialId } from '../sim/materials.ts';

export interface MaterialLook {
  color: number;
  roughness: number;
  metalness: number;
  opacity?: number;
  /** Self-glow so pale materials (ice) still read against the dark garage. */
  emissive?: number;
  /** Tray swatch colour (CSS). */
  swatch: string;
}

export const MATERIAL_LOOKS: Readonly<Record<MaterialId, MaterialLook>> = {
  wood: { color: 0xc8955a, roughness: 0.75, metalness: 0, swatch: '#c8955a' },
  steel: { color: 0xc9ced6, roughness: 0.25, metalness: 0.9, swatch: '#b8bcc4' },
  rubber: { color: 0xd8402f, roughness: 0.9, metalness: 0, swatch: '#d8402f' },
  ice: {
    color: 0xbfe6ff,
    roughness: 0.05,
    metalness: 0.1,
    opacity: 0.75,
    emissive: 0x2a5f86,
    swatch: '#bfe6ff',
  },
  felt: { color: 0x2f6b3f, roughness: 1, metalness: 0, swatch: '#2f6b3f' },
  golf: { color: 0xf7f7f2, roughness: 0.55, metalness: 0, swatch: '#f7f7f2' },
  celluloid: { color: 0xff8a1f, roughness: 0.6, metalness: 0, swatch: '#ff8a1f' },
};
