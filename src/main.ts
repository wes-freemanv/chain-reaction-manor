// Entry point: wires the headless Game to input, rendering and UI.
import './style.css';
import { initRapier } from './sim/physics.ts';
import { checkpointHashes } from './sim/hash.ts';
import type { BodyState } from './sim/sim.ts';
import type { PartSpec } from './sim/parts.ts';
import { worldShapes } from './sim/shapes.ts';
import { MAX_STEPS_PER_FRAME, MM_PER_M, SIM_DT } from './sim/constants.ts';
import { EventBus } from './core/event-bus.ts';
import type { GameEvents } from './core/events.ts';
import type { Action } from './core/actions.ts';
import { Game } from './game/game.ts';
import { DEFAULT_LEVEL_ID, LEVELS } from './levels/index.ts';
import { createSceneView, type DrawPart } from './render/scene.ts';
import { attachKeyboardMouse } from './input/keyboard-mouse.ts';
import { createTray } from './ui/tray.ts';
import { createHud } from './ui/hud.ts';
import { createSfx, type SfxLogEntry } from './audio/sfx.ts';

declare global {
  interface Window {
    render_game_to_text?: () => string;
    advanceTime?: (ms: number) => void;
    boardToScreen?: (xMm: number, yMm: number) => { x: number; y: number };
    sfx_log?: () => readonly SfxLogEntry[];
  }
}

/** Static level parts wider than this are scenery (floors), not machine, for the Run fit. */
const FIT_IGNORE_HALF_WIDTH_MM = 2000;

/** Bounding box (mm) of the machine, for the camera fit on Run (feel decision 7). */
function machineBox(parts: readonly PartSpec[]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of parts) {
    if (p.type === 'static-box' && p.hw > FIT_IGNORE_HALF_WIDTH_MM) continue;
    for (const w of worldShapes(p)) {
      const r = w.kind === 'circle' ? w.r : Math.max(w.hw, w.hh);
      minX = Math.min(minX, w.x - r);
      maxX = Math.max(maxX, w.x + r);
      minY = Math.min(minY, w.y - r);
      maxY = Math.max(maxY, w.y + r);
    }
  }
  return Number.isFinite(minX)
    ? { minX, maxX, minY, maxY }
    : { minX: -1500, maxX: 1500, minY: 0, maxY: 1500 };
}

async function boot() {
  const container = document.querySelector<HTMLElement>('#app');
  if (!container) throw new Error('#app container missing');
  // ?level=<id>, or #<id> (hosted builds only keep the hash). Changing the hash reloads.
  const levelId =
    new URLSearchParams(location.search).get('level') ??
    (location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : DEFAULT_LEVEL_ID);
  window.addEventListener('hashchange', () => location.reload());
  const level = LEVELS[levelId] ?? LEVELS[DEFAULT_LEVEL_ID];

  const R = await initRapier();
  const bus = new EventBus<GameEvents>();
  const game = new Game(R, level, bus);
  const view = createSceneView(container);
  const ui = document.createElement('div');
  ui.className = 'ui';
  container.appendChild(ui);

  const dispatch = (a: Action) => {
    if (a.type === 'pan') view.camera.pan(a.dx, a.dy);
    else if (a.type === 'zoom') view.camera.zoom(a.delta);
    else game.dispatch(a);
  };
  const tray = createTray(ui, level.tray, (slot) => dispatch({ type: 'pick', slot }));
  createHud(
    ui,
    bus,
    level.name,
    Object.values(LEVELS).map((l) => ({ id: l.id, name: l.name, current: l.id === level.id })),
  );
  const input = attachKeyboardMouse({
    target: view.canvas,
    screenToBoard: view.screenToBoard,
    emit: dispatch,
  });
  const fixtureHud =
    import.meta.env.DEV && level.golden
      ? (await import('./dev/fixture-hud.ts')).createFixtureHud(container, level.golden)
      : null;

  // Run-time render state: interpolation buffers and checkpoint hashes of the current run.
  let prev: BodyState[] = [];
  let curr: BodyState[] = [];
  let hashes: Record<string, string> = {};
  let runGeneration = 0;

  const drawParts = (): DrawPart[] => [
    ...level.parts.map((spec) => ({ owner: 'level' as const, spec })),
    ...game.build.parts.map((p) => ({ owner: 'player' as const, spec: p.spec })),
  ];

  bus.on('runArming', () => view.camera.beginRun(machineBox(game.build.allParts())));
  bus.on('runStarted', () => {
    prev = curr = game.sim?.readBodies() ?? [];
    view.camera.startFollow();
  });
  bus.on('modeChanged', ({ mode }) => {
    if (mode !== 'build') return;
    runGeneration += 1;
    hashes = {};
    prev = curr = [];
    view.snapTweens(); // parts snap straight back (feel decision 8)
    view.clearGoals();
    view.camera.endRun();
  });
  const sfx = createSfx();
  bus.on('goalHit', ({ id, kind, speed }) => {
    view.lightGoal(id);
    if (kind === 'bell') sfx.bell(speed);
  });
  bus.on('placementRefused', ({ reason }) => {
    if (reason === 'trayEmpty') tray.shake();
    else view.shake();
  });

  /** One fixed tick: advances arming or the sim, and records snapshots for hashing. */
  const tick = () => {
    const before = game.sim?.stepCount ?? 0;
    game.tick();
    const sim = game.sim;
    if (!sim || sim.stepCount === before) return;
    prev = curr;
    curr = sim.readBodies();
    if (sim.snapshots.has(sim.stepCount)) {
      const gen = runGeneration;
      void checkpointHashes(sim).then((h) => {
        if (gen === runGeneration) hashes = h;
      });
    }
  };

  const render = (alpha: number, dt: number) => {
    const b = game.build;
    if (game.mode.kind === 'build') {
      view.renderBuild(
        {
          parts: drawParts(),
          ghost: b.ghost(),
          ghostValid: b.ghostValid(),
          hiddenId: b.holding?.mode === 'move' ? b.holding.id : null,
          hoverId: b.hover,
          selectionId: b.selection,
        },
        dt,
      );
      view.canvas.style.cursor =
        b.holding?.mode === 'new'
          ? 'crosshair'
          : b.holding
            ? 'grabbing'
            : b.hover
              ? 'grab'
              : 'default';
    } else {
      view.renderRun(drawParts(), prev, curr, alpha, dt);
      view.canvas.style.cursor = 'default';
    }
    const held = b.holding?.mode === 'new' ? b.holding : null;
    const selected = b.parts.find((p) => p.spec.id === b.selection);
    tray.update(
      b.traySlots().map((slot) => {
        const allowed = b.allowedMaterials(slot.kind);
        const mat =
          held?.kind === slot.kind
            ? held.mat
            : selected?.kind === slot.kind && selected.spec.mat
              ? selected.spec.mat
              : allowed[0];
        return { ...slot, mat, swappable: allowed.length > 1 };
      }),
      held?.kind ?? null,
    );
    fixtureHud?.update(game.sim?.stepCount ?? 0, hashes);
  };

  // Fixed-step accumulator loop: game ticks at 120 Hz, rendering at display rate.
  let acc = 0;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, MAX_STEPS_PER_FRAME * SIM_DT);
    last = now;
    acc += dt;
    input.update(dt);
    while (acc >= SIM_DT) {
      tick();
      acc -= SIM_DT;
    }
    render(acc / SIM_DT, dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  if (import.meta.env.DEV) {
    window.sfx_log = () => sfx.log;
    const round = (v: number) => Math.round(v * 10000) / 10000;
    window.render_game_to_text = () => {
      const b = game.build;
      const ghost = b.ghost();
      return JSON.stringify({
        level: level.id,
        mode: game.mode.kind,
        sub: game.mode.kind === 'run' ? game.mode.sub : null,
        simStep: game.sim?.stepCount ?? 0,
        ended: game.ended,
        hashes,
        parts: b.parts.map((p) => ({
          id: p.spec.id,
          kind: p.kind,
          x: p.spec.x,
          y: p.spec.y,
          rot: p.spec.rot,
          mat: p.spec.mat,
        })),
        holding: b.holding
          ? {
              mode: b.holding.mode,
              kind: b.holding.kind,
              ...ghost,
              mat: ghost?.mat,
              valid: b.ghostValid(),
            }
          : null,
        goals: game.goalIds().map((id) => ({
          id,
          kind: level.parts.find((p) => p.id === id)!.type,
          fired: game.firedGoals.has(id),
        })),
        works: game.allGoalsFired(),
        selection: b.selection,
        hover: b.hover,
        snap: b.snap,
        tray: b.traySlots(),
        camera: {
          mode: view.camera.mode,
          x: round(view.camera.view.x),
          y: round(view.camera.view.y),
          halfHeight: round(view.camera.view.halfHeight),
        },
        bodies: curr
          .filter((s) => s.dynamic)
          .map((s) => ({ id: s.id, x: round(s.x * MM_PER_M), y: round(s.y * MM_PER_M) })),
      });
    };
    window.advanceTime = (ms: number) => {
      const ticks = Math.round(ms / 1000 / SIM_DT);
      for (let i = 0; i < ticks; i++) tick();
      render(1, ms / 1000);
    };
    window.boardToScreen = (x, y) => view.boardToScreen(x, y);
  }
}

boot().catch((err) => {
  console.error('Boot failed', err);
});
