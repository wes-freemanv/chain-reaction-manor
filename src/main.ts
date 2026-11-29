import './style.css';
import { initRapier } from './sim/physics.ts';
import { createSim } from './sim/sim.ts';
import { checkpointHashes } from './sim/hash.ts';
import type { BodyState } from './sim/sim.ts';
import { DOMINO_RUN } from './sim/fixtures/domino-run.ts';
import { SIM_DT, MAX_STEPS_PER_FRAME } from './sim/constants.ts';
import { createView } from './render/scene.ts';

declare global {
  interface Window {
    render_game_to_text?: () => string;
    advanceTime?: (ms: number) => void;
  }
}

const CHECKPOINTS = [120, 600, 1200];

async function boot() {
  const container = document.querySelector<HTMLElement>('#app');
  if (!container) throw new Error('#app container missing');

  const R = await initRapier();
  const sim = createSim(R, DOMINO_RUN, { checkpoints: CHECKPOINTS });
  const view = createView(container, DOMINO_RUN);

  // Interpolation buffers: body states after the previous and the latest sim step.
  let prev: BodyState[] = sim.readBodies();
  let curr: BodyState[] = prev;
  let hashes: Record<string, string> = {};
  let generation = 0;

  const step = () => {
    sim.step();
    prev = curr;
    curr = sim.readBodies();
    if (sim.snapshots.has(sim.stepCount)) {
      const gen = generation;
      void checkpointHashes(sim).then((h) => {
        if (gen === generation) hashes = h;
      });
    }
  };

  const rebuild = () => {
    generation += 1;
    sim.rebuild();
    prev = curr = sim.readBodies();
    hashes = {};
    acc = 0;
  };

  const hud = import.meta.env.DEV
    ? (await import('./dev/fixture-hud.ts')).createFixtureHud(container)
    : null;

  // Fixed-step accumulator loop: sim at 120 Hz, render interpolated at display rate.
  let acc = 0;
  let last = performance.now();
  const frame = (now: number) => {
    acc += Math.min((now - last) / 1000, MAX_STEPS_PER_FRAME * SIM_DT);
    last = now;
    while (acc >= SIM_DT) {
      step();
      acc -= SIM_DT;
    }
    view.render(prev, curr, acc / SIM_DT);
    hud?.update(sim.stepCount, hashes);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  if (import.meta.env.DEV) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyR' && !e.repeat) rebuild();
    });
    const round = (v: number) => Math.round(v * 10000) / 10000;
    window.render_game_to_text = () =>
      JSON.stringify({
        mode: 'fixture',
        fixture: 'domino-run',
        rapierVersion: R.version(),
        simStep: sim.stepCount,
        simTime: round(sim.stepCount * SIM_DT),
        hashes,
        bodies: curr
          .filter((b) => b.dynamic)
          .map((b) => ({
            id: b.id,
            type: b.type,
            x: round(b.x),
            y: round(b.y),
            z: b.z,
            rotDeg: round((2 * Math.atan2(b.qz, b.qw) * 180) / Math.PI),
          })),
      });
    window.advanceTime = (ms: number) => {
      const steps = Math.round(ms / 1000 / SIM_DT);
      for (let i = 0; i < steps; i++) step();
      view.render(prev, curr, 1);
    };
  }
}

boot().catch((err) => {
  console.error('Boot failed', err);
});
