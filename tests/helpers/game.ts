import { initRapier } from '../../src/sim/physics.ts';
import { Game, type GameOptions } from '../../src/game/game.ts';
import { EventBus } from '../../src/core/event-bus.ts';
import type { GameEvents } from '../../src/core/events.ts';
import { GARAGE_TEST } from '../../src/levels/garage-test.ts';
import type { LevelDef } from '../../src/levels/types.ts';

export type Recorded = { name: keyof GameEvents; payload: unknown }[];

/** A Game plus a log of every event it emitted. */
export async function makeGame(level: LevelDef = GARAGE_TEST, opts: GameOptions = {}) {
  const R = await initRapier();
  const bus = new EventBus<GameEvents>();
  const events: Recorded = [];
  for (const name of [
    'modeChanged',
    'runArming',
    'runStarted',
    'runEnded',
    'buildChanged',
    'placementRefused',
    'goalHit',
  ] as const) {
    bus.on(name, (payload) => events.push({ name, payload }));
  }
  const game = new Game(R, level, bus, opts);
  return { game, events };
}

/** Pick a tray slot, move the cursor to (x, y) mm and press: places the held part. */
export function placeAt(game: Game, slot: number, x: number, y: number): boolean {
  game.dispatch({ type: 'pick', slot });
  game.dispatch({ type: 'cursorMove', x, y });
  return game.dispatch({ type: 'place' });
}

/** Garage-test positions that are known to be valid (clear of the floor and the ledge). */
export const SPOTS = {
  ballOnLedge: { x: -1300, y: 1100 },
  plankMid: { x: -900, y: 500 },
  clear: { x: 1000, y: 800 },
} as const;
