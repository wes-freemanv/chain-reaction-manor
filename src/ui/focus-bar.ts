// Focus bar (milestone 12): in rooms, the build camera's focus areas as buttons (F / Shift+F,
// or the right-stick click, cycle them). Hidden on the 2.5D board.
import type { RoomCamera } from '../render/room-camera.ts';

export function createFocusBar(
  parent: HTMLElement,
  room: RoomCamera | null,
  onStep: (dir: 1 | -1) => void,
) {
  const root = document.createElement('div');
  root.className = 'focus-bar';
  root.hidden = room === null;
  const buttons: HTMLButtonElement[] = [];
  if (room) {
    const label = document.createElement('span');
    label.className = 'focus-label';
    label.textContent = 'View (F)';
    root.appendChild(label);
    room.focus.forEach((f, i) => {
      const b = document.createElement('button');
      b.textContent = f.name;
      b.addEventListener('mousedown', (e) => e.preventDefault()); // keep keys with the game
      b.addEventListener('click', () => {
        const n = room.focus.length;
        const steps = (i - room.focusIndex + n) % n;
        for (let k = 0; k < steps; k++) onStep(1);
      });
      buttons.push(b);
      root.appendChild(b);
    });
  }
  parent.appendChild(root);
  const update = () => {
    if (!room) return;
    buttons.forEach((b, i) => b.classList.toggle('active', i === room.focusIndex));
  };
  update();
  return {
    update,
    show(visible: boolean) {
      root.hidden = !room || !visible;
    },
  };
}
