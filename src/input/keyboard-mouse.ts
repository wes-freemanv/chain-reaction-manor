// Mouse + keyboard -> semantic actions (tech.md rule 8). Gameplay never sees DOM events.
import type { Action } from '../core/actions.ts';

export interface KeyboardMouseDeps {
  /** Element that receives pointer input (the game canvas). */
  target: HTMLElement;
  /** Client px -> board mm, or null if the ray misses the board plane. Rooms add z. */
  screenToBoard(clientX: number, clientY: number): { x: number; y: number; z?: number } | null;
  /** Rooms (milestone 12): middle-drag orbits instead of panning. */
  room?: boolean;
  emit(action: Action): void;
  /** Any real mouse or keyboard input (device-following prompts, milestone 03). */
  onActivity?(): void;
}

export interface KeyboardMouse {
  /** Call once per frame: emits continuous WASD panning. */
  update(dtSeconds: number): void;
  detach(): void;
}

/** WASD pan speed, board mm per second. */
const PAN_SPEED_MM_S = 2500;

export function attachKeyboardMouse(deps: KeyboardMouseDeps): KeyboardMouse {
  const { target, screenToBoard } = deps;
  const emit = (a: Action) => {
    deps.onActivity?.();
    deps.emit(a);
  };
  const held = new Set<string>();
  let middleDrag: { x: number; y: number } | null = null;

  const onMouseMove = (e: MouseEvent) => {
    if (middleDrag && deps.room) {
      emit({ type: 'orbit', dx: e.clientX - middleDrag.x, dy: e.clientY - middleDrag.y });
      middleDrag = { x: e.clientX, y: e.clientY };
    } else if (middleDrag) {
      const a = screenToBoard(middleDrag.x, middleDrag.y);
      const b = screenToBoard(e.clientX, e.clientY);
      if (a && b) emit({ type: 'pan', dx: a.x - b.x, dy: a.y - b.y });
      middleDrag = { x: e.clientX, y: e.clientY };
    }
    const p = screenToBoard(e.clientX, e.clientY);
    if (p) emit({ type: 'cursorMove', x: p.x, y: p.y, z: p.z });
  };
  const onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) {
      const p = screenToBoard(e.clientX, e.clientY);
      if (p) emit({ type: 'cursorMove', x: p.x, y: p.y, z: p.z });
      emit({ type: 'place' });
    } else if (e.button === 1) {
      e.preventDefault();
      middleDrag = { x: e.clientX, y: e.clientY };
    } else if (e.button === 2) {
      emit({ type: 'swapMaterial', dir: 1 }); // gameplan: right-click = material
    }
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) emit({ type: 'release' });
    if (e.button === 1) middleDrag = null;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault(); // also stops Ctrl+wheel page zoom
    const dir = e.deltaY < 0 ? 1 : -1;
    if (e.ctrlKey) emit({ type: 'rotateFine', dir });
    else emit({ type: 'zoom', delta: -dir });
  };
  const onContextMenu = (e: Event) => e.preventDefault();

  /** Typing into a form field (the editor panel) is never a game action. */
  const typing = (e: KeyboardEvent) =>
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    e.target instanceof HTMLSelectElement;

  const onKeyDown = (e: KeyboardEvent) => {
    if (typing(e)) return;
    const code = e.code;
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      emit({ type: 'toggleSnap', held: true });
      return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) {
      held.add(code);
      return;
    }
    const digit = /^Digit([1-9])$/.exec(code);
    if (digit && !e.repeat) {
      emit({ type: 'pick', slot: Number(digit[1]) - 1 });
      return;
    }
    switch (code) {
      case 'KeyQ':
        emit({ type: 'rotateCoarse', dir: 1 });
        break;
      case 'KeyE':
        emit({ type: 'rotateCoarse', dir: -1 });
        break;
      case 'Space':
        e.preventDefault(); // never "click" a focused button or scroll
        if (!e.repeat) emit({ type: 'runPause' });
        break;
      case 'KeyR':
        if (!e.repeat) emit({ type: 'reset' });
        break;
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        emit({ type: 'delete' });
        break;
      case 'Tab':
        e.preventDefault(); // keep focus on the game
        emit({ type: 'swapMaterial', dir: e.shiftKey ? -1 : 1 });
        break;
      case 'BracketLeft':
      case 'BracketRight':
        // Editor: resize the selected plank; Shift picks height instead of width.
        emit({
          type: 'resize',
          axis: e.shiftKey ? 'h' : 'w',
          dir: code === 'BracketRight' ? 1 : -1,
        });
        break;
      case 'Comma':
      case 'Period':
        // Run timeline (milestone 11): one sim step (Shift: half a second), pausing.
        emit({ type: 'scrub', steps: (code === 'Period' ? 1 : -1) * (e.shiftKey ? 60 : 1) });
        break;
      case 'KeyT':
        if (!e.repeat) emit({ type: 'slowmo' });
        break;
      // Rooms (milestone 12): focus areas, tilt and lift.
      case 'KeyF':
        if (!e.repeat) emit({ type: 'focus', dir: e.shiftKey ? -1 : 1 });
        break;
      case 'KeyZ':
      case 'KeyC':
        emit({ type: 'tilt', dir: code === 'KeyZ' ? 1 : -1 });
        break;
      case 'PageUp':
      case 'PageDown':
        e.preventDefault();
        emit({ type: 'lift', dir: code === 'PageUp' ? 1 : -1 });
        break;
      case 'Escape':
        emit({ type: 'cancel' });
        break;
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight')
      emit({ type: 'toggleSnap', held: false });
    held.delete(e.code);
  };
  const onBlur = () => {
    held.clear();
    middleDrag = null;
    deps.emit({ type: 'toggleSnap', held: false }); // focus loss is not player activity
  };

  target.addEventListener('mousemove', onMouseMove);
  target.addEventListener('mousedown', onMouseDown);
  target.addEventListener('wheel', onWheel, { passive: false });
  target.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    update(dt) {
      const dx = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      const dy = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0);
      if (dx || dy)
        emit({ type: 'pan', dx: dx * PAN_SPEED_MM_S * dt, dy: dy * PAN_SPEED_MM_S * dt });
    },
    detach() {
      target.removeEventListener('mousemove', onMouseMove);
      target.removeEventListener('mousedown', onMouseDown);
      target.removeEventListener('wheel', onWheel);
      target.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
