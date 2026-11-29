import './style.css';
import { initRapier, createSim } from './sim/physics';
import { SIM_DT, MAX_STEPS_PER_FRAME } from './sim/constants';
import { createView } from './render/scene';

declare global {
  interface Window {
    render_game_to_text?: () => string;
    advanceTime?: (ms: number) => void;
  }
}

async function boot() {
  const container = document.querySelector<HTMLElement>('#app');
  if (!container) throw new Error('#app container missing');

  const R = await initRapier();
  const sim = createSim(R);
  const view = createView(container);

  // Fixed-step accumulator loop: sim at 120 Hz, render at display rate.
  let acc = 0;
  let last = performance.now();
  const frame = (now: number) => {
    acc += Math.min((now - last) / 1000, MAX_STEPS_PER_FRAME * SIM_DT);
    last = now;
    while (acc >= SIM_DT) {
      sim.step();
      acc -= SIM_DT;
    }
    view.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  if (import.meta.env.DEV) {
    window.render_game_to_text = () =>
      JSON.stringify({
        mode: 'boot',
        rapierVersion: R.version(),
        simStep: sim.stepCount,
        simTime: +(sim.stepCount * SIM_DT).toFixed(4),
        bodies: sim.world.bodies.len(),
      });
    window.advanceTime = (ms: number) => {
      const steps = Math.round(ms / 1000 / SIM_DT);
      for (let i = 0; i < steps; i++) sim.step();
      view.render();
    };
  }
}

boot().catch((err) => {
  console.error('Boot failed', err);
});
