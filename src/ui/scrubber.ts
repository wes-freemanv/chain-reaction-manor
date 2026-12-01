// Run timeline bar (milestone 11): play/pause, the recorded span with the playhead, the time,
// and a slow-motion toggle. Dragging or clicking the track jumps the playhead (and pauses).
import { SIM_DT } from '../sim/constants.ts';

export interface ScrubberState {
  playhead: number;
  frontier: number;
  paused: boolean;
  slow: boolean;
}

export function createScrubber(
  parent: HTMLElement,
  on: { playPause: () => void; scrubTo: (step: number) => void; slowmo: () => void },
) {
  const root = document.createElement('div');
  root.className = 'scrubber';
  root.hidden = true;
  const play = document.createElement('button');
  play.className = 'scrubber-play';
  play.title = 'Pause / resume (Space)';
  const track = document.createElement('div');
  track.className = 'scrubber-track';
  track.title = 'Drag to scrub (, and . step)';
  const fill = document.createElement('div');
  fill.className = 'scrubber-fill';
  const head = document.createElement('div');
  head.className = 'scrubber-head';
  track.append(fill, head);
  const time = document.createElement('span');
  time.className = 'scrubber-time';
  const slow = document.createElement('button');
  slow.className = 'scrubber-slow';
  slow.title = 'Slow motion (T)';
  slow.textContent = '¼×';
  root.append(play, track, time, slow);
  parent.appendChild(root);

  // The track always spans the whole recording, so its left edge is step 0.
  let frontier = 0;
  const stepAt = (clientX: number) => {
    const r = track.getBoundingClientRect();
    const f = r.width > 0 ? (clientX - r.left) / r.width : 0;
    return Math.round(Math.max(0, Math.min(1, f)) * frontier);
  };
  let dragging = false;
  track.addEventListener('pointerdown', (e) => {
    dragging = true;
    track.setPointerCapture?.(e.pointerId);
    on.scrubTo(stepAt(e.clientX));
    e.preventDefault();
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging) on.scrubTo(stepAt(e.clientX));
  });
  const stop = () => (dragging = false);
  track.addEventListener('pointerup', stop);
  track.addEventListener('pointercancel', stop);
  // Buttons never keep focus, so Space stays the game's.
  for (const b of [play, slow]) b.addEventListener('mousedown', (e) => e.preventDefault());
  play.addEventListener('click', () => on.playPause());
  slow.addEventListener('click', () => on.slowmo());

  return {
    root,
    show(visible: boolean) {
      root.hidden = !visible;
      if (!visible) dragging = false;
    },
    update(s: ScrubberState) {
      frontier = s.frontier;
      const pct = s.frontier > 0 ? (s.playhead / s.frontier) * 100 : 100;
      fill.style.width = `${pct}%`;
      head.style.left = `${pct}%`;
      play.textContent = s.paused ? '▶' : '❚❚';
      time.textContent = `${(s.playhead * SIM_DT).toFixed(2)} s / ${(s.frontier * SIM_DT).toFixed(1)} s`;
      slow.classList.toggle('on', s.slow);
      root.classList.toggle('paused', s.paused);
    },
  };
}
