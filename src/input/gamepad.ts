// Gamepad -> semantic actions (milestone 03). Standard mapping, Xbox layout (PlayStation
// equivalent). mapPad is pure: one frame's previous and current pad state, plus the game
// context, in; actions out. createGamepadInput polls navigator.getGamepads() each frame,
// adds hold-to-repeat for fine rotation, and handles disconnects.
import type { Action } from '../core/actions.ts';
import { softSnap, type Pt } from './soft-snap.ts';

export const DEADZONE = 0.15;
/** Cursor speed at full deflection, board mm/s (response curve: magnitude squared). */
const CURSOR_SPEED_MM_S = 1800;
const PAN_SPEED_MM_S = 2500;
/** Zoom notches per second at full right-stick deflection with a trigger held. */
const ZOOM_NOTCHES_S = 4;
const TRIGGER_ON = 0.5;
/** Fine-rotate auto-repeat while a trigger is held: first delay, then interval, seconds. */
const REPEAT_DELAY_S = 0.3;
const REPEAT_EVERY_S = 0.05;

export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
  /** Right-stick click. */
  RS: 11,
} as const;

export interface PadState {
  id: string;
  /** Button values 0..1 (standard mapping order). */
  buttons: readonly number[];
  /** Left stick x, y, right stick x, y (down/right positive). */
  axes: readonly number[];
}

export interface PadContext {
  /** A part is in hand (new or being dragged). */
  holding: boolean;
  /** Tray slot of the part in hand, or -1. */
  traySlot: number;
  trayCount: number;
  /** Board cursor, mm. */
  cursor: Pt;
  /** Soft-snap targets, mm. */
  attachPoints: readonly Pt[];
  /** Run state (milestone 11): triggers scrub while paused, Y toggles slow motion. */
  run?: 'playing' | 'paused' | null;
  /** Rooms (milestone 12): triggers tilt, D-pad up/down lifts, right-stick click = focus. */
  room?: boolean;
}

/** Radial deadzone: zero inside, rescaled to the full 0..1 range outside, direction kept. */
export function radialDeadzone(x: number, y: number, dz = DEADZONE): Pt {
  const m = Math.sqrt(x * x + y * y);
  if (m <= dz) return { x: 0, y: 0 };
  const k = Math.min(1, (m - dz) / (1 - dz)) / m;
  return { x: x * k, y: y * k };
}

export function padFamily(id: string): 'xbox' | 'playstation' {
  return /054c|playstation|dualshock|dualsense|sony/i.test(id) ? 'playstation' : 'xbox';
}

const down = (s: PadState | null, b: number) => (s?.buttons[b] ?? 0) > TRIGGER_ON;

export function mapPad(
  prev: PadState | null,
  curr: PadState,
  ctx: PadContext,
  dt: number,
): { actions: Action[]; meaningful: boolean } {
  const actions: Action[] = [];
  const pressed = (b: number) => down(curr, b) && !down(prev, b);
  const released = (b: number) => !down(curr, b) && down(prev, b);
  const left = radialDeadzone(curr.axes[0] ?? 0, curr.axes[1] ?? 0);
  const right = radialDeadzone(curr.axes[2] ?? 0, curr.axes[3] ?? 0);
  let meaningful = left.x !== 0 || left.y !== 0 || right.x !== 0 || right.y !== 0;
  for (let b = 0; b < curr.buttons.length; b++) if (pressed(b)) meaningful = true;

  // Cursor: left stick, squared response for precision near the centre, soft-snapped.
  const lm = Math.sqrt(left.x * left.x + left.y * left.y);
  if (lm > 0) {
    const speed = CURSOR_SPEED_MM_S * lm * dt;
    const delta = { x: (left.x / lm) * speed * lm, y: (-left.y / lm) * speed * lm };
    const next = softSnap(ctx.cursor, delta, ctx.attachPoints);
    actions.push({ type: 'cursorMove', x: next.x, y: next.y });
  }

  // Paused run: the triggers scrub, one step on press then faster the harder they're held.
  if (ctx.run === 'paused') {
    const lt = curr.buttons[PAD.LT] ?? 0;
    const rt = curr.buttons[PAD.RT] ?? 0;
    const steps = (t: number, b: number) =>
      pressed(b) ? 1 : t > TRIGGER_ON ? Math.round(t * 2) : 0;
    const net = steps(rt, PAD.RT) - steps(lt, PAD.LT);
    if (net !== 0) actions.push({ type: 'scrub', steps: net });
  }
  // Triggers: fine rotation while holding a part; otherwise the zoom modifier.
  const trigger = ctx.run !== 'paused' && (down(curr, PAD.LT) || down(curr, PAD.RT));
  if (ctx.holding && ctx.room) {
    if (pressed(PAD.LT)) actions.push({ type: 'tilt', dir: 1 });
    if (pressed(PAD.RT)) actions.push({ type: 'tilt', dir: -1 });
  } else if (ctx.holding) {
    if (pressed(PAD.LT)) actions.push({ type: 'rotateFine', dir: 1 });
    if (pressed(PAD.RT)) actions.push({ type: 'rotateFine', dir: -1 });
  }
  if (ctx.room && pressed(PAD.RS)) actions.push({ type: 'focus', dir: 1 });
  if (trigger && !ctx.holding) {
    if (right.y !== 0) actions.push({ type: 'zoom', delta: right.y * ZOOM_NOTCHES_S * dt });
  } else if (right.x !== 0 || right.y !== 0) {
    actions.push({
      type: 'pan',
      dx: right.x * PAN_SPEED_MM_S * dt,
      dy: -right.y * PAN_SPEED_MM_S * dt,
    });
  }

  if (pressed(PAD.A)) actions.push({ type: 'place' });
  if (released(PAD.A)) actions.push({ type: 'release' });
  if (pressed(PAD.B)) actions.push({ type: 'delete' });
  if (pressed(PAD.X)) actions.push({ type: 'swapMaterial', dir: 1 });
  if (ctx.run) {
    if (pressed(PAD.Y)) actions.push({ type: 'slowmo' });
  } else {
    if (pressed(PAD.Y)) actions.push({ type: 'toggleSnap', held: true });
    if (released(PAD.Y)) actions.push({ type: 'toggleSnap', held: false });
  }
  if (pressed(PAD.LB)) actions.push({ type: 'rotateCoarse', dir: 1 });
  if (pressed(PAD.RB)) actions.push({ type: 'rotateCoarse', dir: -1 });
  if (pressed(PAD.START)) actions.push({ type: 'runPause' });
  if (pressed(PAD.BACK)) actions.push({ type: 'reset' });
  if (ctx.room && ctx.holding) {
    if (pressed(PAD.UP)) actions.push({ type: 'lift', dir: 1 });
    if (pressed(PAD.DOWN)) actions.push({ type: 'lift', dir: -1 });
  } else {
    if (pressed(PAD.UP)) actions.push({ type: 'zoom', delta: -1 });
    if (pressed(PAD.DOWN)) actions.push({ type: 'zoom', delta: 1 });
  }
  if (ctx.trayCount > 0 && (pressed(PAD.LEFT) || pressed(PAD.RIGHT))) {
    const step = pressed(PAD.RIGHT) ? 1 : -1;
    const from = ctx.traySlot < 0 ? (step > 0 ? -1 : 0) : ctx.traySlot;
    actions.push({ type: 'pick', slot: (from + step + ctx.trayCount) % ctx.trayCount });
  }
  return { actions, meaningful };
}

/** A pad snapshot from the Gamepad API (first connected pad). */
function readPad(pads: readonly (Gamepad | null)[]): PadState | null {
  for (const p of pads) {
    if (p?.connected) return { id: p.id, buttons: p.buttons.map((b) => b.value), axes: p.axes };
  }
  return null;
}

export interface GamepadDeps {
  getPads(): readonly (Gamepad | null)[];
  context(): PadContext;
  emit(action: Action): void;
  /** Called every frame a pad is read: meaningful input and the pad's id. */
  onActivity(meaningful: boolean, id: string): void;
}

export function createGamepadInput(deps: GamepadDeps) {
  let prev: PadState | null = null;
  let repeatDir: 1 | -1 | 0 = 0;
  let repeatIn = 0;
  return {
    update(dt: number) {
      let pads: readonly (Gamepad | null)[];
      try {
        pads = deps.getPads() ?? [];
      } catch {
        pads = [];
      }
      const curr = readPad(pads);
      if (!curr) {
        // Disconnected (or none): a drag in progress is cancelled, the part springs back.
        if (prev) deps.emit({ type: 'cancel' });
        prev = null;
        repeatDir = 0;
        return;
      }
      const ctx = deps.context();
      const { actions, meaningful } = mapPad(prev, curr, ctx, dt);
      for (const a of actions) deps.emit(a);
      // Hold-to-repeat fine rotation.
      const dir =
        !ctx.holding || ctx.room ? 0 : down(curr, PAD.LT) ? 1 : down(curr, PAD.RT) ? -1 : 0;
      if (dir !== repeatDir) {
        repeatDir = dir;
        repeatIn = REPEAT_DELAY_S;
      } else if (dir !== 0) {
        repeatIn -= dt;
        while (repeatIn <= 0) {
          deps.emit({ type: 'rotateFine', dir });
          repeatIn += REPEAT_EVERY_S;
        }
      }
      deps.onActivity(meaningful, curr.id);
      prev = curr;
    },
  };
}
