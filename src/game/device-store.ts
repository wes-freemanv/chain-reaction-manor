// Freestyle devices saved in the player's browser (milestone 07). A device is a level, stored
// as JSON under one key. Every storage access is guarded: a blocked, full or corrupt store
// reads as empty and a failed save reports an error instead of throwing. No DOM: the storage
// is injected (window.localStorage in the game, an in-memory map in tests).
import { parseLevel } from '../levels/level-io.ts';
import type { LevelDef } from '../levels/types.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface DeviceEntry {
  name: string;
  /** Save time, ms since the epoch (caller-supplied). */
  savedAt: number;
  level: LevelDef;
}

export const DEVICE_STORE_KEY = 'crm.devices.v1';

/** A valid level id from a device name: "Domino run!" -> "domino-run". */
export function deviceId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'device';
}

export function createDeviceStore(storage: StorageLike | null, key = DEVICE_STORE_KEY) {
  const read = (): DeviceEntry[] => {
    let raw: string | null;
    try {
      raw = storage?.getItem(key) ?? null;
    } catch {
      return [];
    }
    if (!raw) return [];
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return [];
    }
    if (!Array.isArray(data)) return [];
    const out: DeviceEntry[] = [];
    for (const e of data) {
      const name = typeof e?.name === 'string' ? e.name : null;
      const r = parseLevel(e?.level);
      if (name && r.ok) out.push({ name, savedAt: Number(e.savedAt) || 0, level: r.level });
    }
    return out.sort((a, b) => b.savedAt - a.savedAt);
  };

  return {
    list(): DeviceEntry[] {
      return read();
    },
    load(name: string): LevelDef | null {
      return read().find((d) => d.name === name)?.level ?? null;
    },
    save(name: string, level: LevelDef, now: number): { ok: true } | { ok: false; error: string } {
      const clean = name.trim();
      if (!clean) return { ok: false, error: 'Give your device a name first.' };
      const entry: DeviceEntry = {
        name: clean,
        savedAt: now,
        level: { id: deviceId(clean), name: clean, parts: level.parts, tray: [] },
      };
      const all = [entry, ...read().filter((d) => d.name !== clean)];
      try {
        if (!storage) throw new Error('no storage');
        storage.setItem(key, JSON.stringify(all));
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not save: this browser is blocking or out of storage.' };
      }
    },
    remove(name: string): boolean {
      const all = read();
      const rest = all.filter((d) => d.name !== name);
      if (rest.length === all.length) return false;
      try {
        storage?.setItem(key, JSON.stringify(rest));
        return true;
      } catch {
        return false;
      }
    },
  };
}
