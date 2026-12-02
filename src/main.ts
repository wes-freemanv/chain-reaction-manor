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
import { DEFAULT_LEVEL_ID, LEVELS as BUILT_IN_LEVELS } from './levels/index.ts';
import { jsonLevels } from './levels/json-levels.ts';
import type { LevelDef } from './levels/types.ts';
import { editorLevel, exportLevel, loadLevel } from './game/editor.ts';
import { createEditorPanel } from './ui/editor-panel.ts';
import { createFreestylePanel } from './ui/freestyle-panel.ts';
import { createLevelSelect } from './ui/level-select.ts';
import { createLevelComplete } from './ui/level-complete.ts';
import { createProgress } from './game/progress.ts';
import { GARAGE_ORDER } from './levels/garage.ts';
import { buildCost, evaluateMedals } from './game/medals.ts';
import { checkRobustness, levelSeed, type RobustnessResult } from './sim/robustness.ts';
import { createSceneView, type DrawPart } from './render/scene.ts';
import { CameraController } from './render/camera.ts';
import { attachKeyboardMouse } from './input/keyboard-mouse.ts';
import { createGamepadInput, padFamily } from './input/gamepad.ts';
import { createDeviceTracker } from './input/device-tracker.ts';
import { attachPoints } from './input/attach-points.ts';
import { createTray } from './ui/tray.ts';
import { createScrubber } from './ui/scrubber.ts';
import { createFocusBar } from './ui/focus-bar.ts';
import { createHud } from './ui/hud.ts';
import { createSfx, type SfxLogEntry } from './audio/sfx.ts';

declare global {
  interface Window {
    render_game_to_text?: () => string;
    advanceTime?: (ms: number) => void;
    boardToScreen?: (xMm: number, yMm: number, zMm?: number) => { x: number; y: number };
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

/** The Robustness seal in a Web Worker (tech.md rule 6); on the main thread if workers fail. */
function runRobustness(
  levelParts: readonly PartSpec[],
  playerParts: readonly PartSpec[],
  seed: number,
): Promise<RobustnessResult> {
  return new Promise((resolve) => {
    const fallback = async () =>
      resolve(checkRobustness(await initRapier(), levelParts, playerParts, seed));
    try {
      const worker = new Worker(new URL('./workers/robustness.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (e: MessageEvent<RobustnessResult>) => {
        resolve(e.data);
        worker.terminate();
      };
      worker.onerror = () => {
        worker.terminate();
        void fallback();
      };
      worker.postMessage({ levelParts, playerParts, seed });
    } catch {
      void fallback();
    }
  });
}

/** window.localStorage, or null when the browser blocks it. */
function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** A fresh level for the editor: floor and end walls, like the Garage bench. */
function blankLevel(): LevelDef {
  return {
    id: 'new-level',
    name: 'New level',
    parts: [
      { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50, mat: 'wood' },
      { id: 2, type: 'static-box', x: -2980, y: 1000, rot: 0, hw: 20, hh: 1000, mat: 'wood' },
      { id: 3, type: 'static-box', x: 2980, y: 1000, rot: 0, hw: 20, hh: 1000, mat: 'wood' },
    ],
    tray: [{ kind: 'ball', count: 1 }],
  };
}

async function boot() {
  const container = document.querySelector<HTMLElement>('#app');
  if (!container) throw new Error('#app container missing');
  // Routes: ?level=<id> or #<id> plays a level; ?editor[&level=<id>] or #editor[=<id>] opens
  // the level editor (milestone 06). Hosted builds only keep the hash. Changing it reloads.
  const LEVELS: Record<string, LevelDef> = { ...BUILT_IN_LEVELS, ...jsonLevels() };
  const query = new URLSearchParams(location.search);
  const hash = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : '';
  const freestyle = query.has('freestyle') || hash === 'freestyle';
  const editing =
    freestyle || query.has('editor') || hash === 'editor' || hash.startsWith('editor=');
  const requested = freestyle
    ? null
    : (query.get('level') ?? (hash.startsWith('editor=') ? hash.slice(7) : editing ? null : hash));
  const levelId = requested || DEFAULT_LEVEL_ID;
  window.addEventListener('hashchange', () => location.reload());

  // The front door (milestone 09): no route, ?levels or #levels shows the level-select screen.
  const progress = createProgress(browserStorage(), GARAGE_ORDER);
  const garage = GARAGE_ORDER.map((id) => LEVELS[id]).filter((l): l is LevelDef => !!l);
  if (query.has('levels') || hash === 'levels' || (!editing && !requested && !query.has('level'))) {
    createLevelSelect(
      container,
      garage.map((l) => ({ level: l, state: progress.state(l.id), medals: progress.medals(l.id) })),
      [
        { route: 'freestyle', name: 'Freestyle', note: 'Build anything, save and share it' },
        {
          route: { level: 'room-test' },
          name: '3D room preview',
          note: 'Build from above on a table: steer the shelf ball into the bell',
        },
        {
          route: { level: 'material-lab' },
          name: 'Material lab',
          note: 'Ice, wood and felt side by side',
        },
        { route: { level: 'garage-test' }, name: 'Test bench', note: 'Every part, one bell' },
        { route: 'editor', name: 'Level editor', note: 'Make your own levels' },
      ],
    );
    if (import.meta.env.DEV) {
      window.render_game_to_text = () =>
        JSON.stringify({
          screen: 'select',
          progress: progress.solved(),
          levels: garage.map((l) => ({
            id: l.id,
            name: l.name,
            state: progress.state(l.id),
            medals: progress.medals(l.id),
          })),
        });
      window.advanceTime = () => {};
    }
    return;
  }
  // The editor opens the requested level, or a blank one; play mode falls back to the default.
  const draft: LevelDef = editing
    ? (requested && LEVELS[requested]) || blankLevel()
    : (LEVELS[levelId] ?? LEVELS[DEFAULT_LEVEL_ID]);
  const level = freestyle ? editorLevel('freestyle', 'Freestyle') : editing ? editorLevel() : draft;

  const R = await initRapier();
  const bus = new EventBus<GameEvents>();
  const game = new Game(R, level, bus);
  if (editing) loadLevel(game.build, draft);
  if (editing) document.body.classList.add('editor'); // panel column; before sizing the canvas
  // Rooms (milestone 12): full 3D, seen from above, with focus areas.
  const view = createSceneView(
    container,
    level.space === '3d' && level.room
      ? { bounds: level.room, focus: level.focus ?? [] }
      : undefined,
  );
  if (view.room) document.body.classList.add('room');
  const ui = document.createElement('div');
  ui.className = editing ? 'ui editor-mode' : 'ui';
  container.appendChild(ui);

  // Set once the run-time render state exists (below); scrubbing shows the new playhead.
  let showPlayhead = () => {};
  const dispatch = (a: Action) => {
    if (a.type === 'orbit') view.room?.orbit(a.dx, a.dy);
    else if (a.type === 'focus') {
      view.room?.nextFocus(a.dir);
      focusBar.update();
    } else if (a.type === 'pan') view.camera.pan(a.dx, a.dy);
    else if (a.type === 'zoom') view.camera.zoom(a.delta);
    else if (game.dispatch(a) && (a.type === 'scrub' || a.type === 'scrubTo')) showPlayhead();
  };
  const tray = createTray(ui, level.tray, (slot) => dispatch({ type: 'pick', slot }));
  // Rooms (milestone 12): the focus bar names the areas the build camera can jump to.
  const focusBar = createFocusBar(ui, view.room, (dir) => dispatch({ type: 'focus', dir }));
  // HUD: a Levels link back to the select screen; dev builds also list every level.
  const hud = createHud(
    ui,
    bus,
    level.name,
    [
      { id: 'levels', name: '◀ Levels', current: false },
      ...(import.meta.env.DEV
        ? [
            ...Object.values(LEVELS).map((l) => ({
              id: l.id,
              name: l.name,
              current: !editing && l.id === level.id,
            })),
            { id: 'freestyle', name: 'Freestyle', current: freestyle },
            { id: 'editor', name: 'Level editor', current: editing && !freestyle },
          ]
        : []),
    ],
    view.room !== null,
  );
  // Level complete (milestone 09): a Garage level's run that earns Works is saved as solved.
  const inGarage = !editing && GARAGE_ORDER.includes(level.id);
  const nextId = inGarage ? progress.next(level.id) : null;
  const complete = inGarage
    ? createLevelComplete(ui, {
        nextId,
        nextName: nextId ? (LEVELS[nextId]?.name ?? null) : null,
        onRetry: () => dispatch({ type: 'reset' }),
      })
    : null;
  // Medals (milestone 10): Elegance is decided at Works (the player's part cost), Spectacle
  // as the run goes on (the score only grows), and the Robustness seal in a worker.
  const targets = level.medals;
  let medalRun = 0;
  let spectacleShown = -1;
  bus.on('goalHit', ({ all }) => {
    if (!all || !inGarage || !complete) return;
    const runId = ++medalRun;
    const cost = buildCost(game.build.parts);
    const now = evaluateMedals({ works: true, cost, spectacle: 0, targets });
    progress.solve(level.id, { elegance: now.elegance });
    complete.set('works', { earned: true, detail: '' });
    complete.set('elegance', {
      earned: now.elegance,
      detail: targets ? `cost ${cost} / ${targets.elegance}` : '',
    });
    spectacleShown = -1;
    complete.set('robust', { earned: false, pending: true, detail: 'testing 20 nudged runs…' });
    complete.show();
    runRobustness(
      level.parts,
      game.build.parts.map((p) => p.spec),
      levelSeed(level.id),
    ).then((r) => {
      if (runId !== medalRun) return; // a newer run (or a Reset) owns the panel now
      if (r.sealed) progress.award(level.id, { robust: true });
      complete.set('robust', {
        earned: r.sealed,
        detail: r.sealed
          ? `sealed (${r.passed}/${r.runs})`
          : `${r.passed}/${r.runs} nudged runs worked`,
      });
    });
  });
  bus.on('modeChanged', ({ mode }) => {
    if (mode !== 'build') return;
    medalRun += 1;
    complete?.hide();
  });
  /** Each frame: live Spectacle on the panel, and the HUD's cost and targets line. */
  const updateMedals = () => {
    if (!targets) return;
    const cost = buildCost(game.build.parts);
    hud.setTargets(
      `Parts cost ${cost} · ◆ Elegance ≤ ${targets.elegance} · ★ Spectacle ≥ ${targets.spectacle}`,
    );
    if (!complete || medalRun === 0 || !game.sim || !game.allGoalsFired()) return;
    const score = game.sim.spectacle().score;
    if (score === spectacleShown) return;
    spectacleShown = score;
    const earned = score >= targets.spectacle;
    if (earned) progress.award(level.id, { spectacle: true });
    complete.set('spectacle', { earned, detail: `${score} / ${targets.spectacle}` });
  };
  /** Replaces the board with a level's parts (editor Load, Freestyle load/New/paste). */
  const loadBoard = (l: LevelDef) => {
    if (game.mode.kind !== 'build') game.dispatch({ type: 'reset' });
    game.build.clear();
    loadLevel(game.build, l);
  };
  if (freestyle)
    createFreestylePanel(document.body, {
      current: (name) => exportLevel(game.build, { id: 'device', name, tray: [] }),
      load: (l) => loadBoard(l ?? blankLevel()),
    });
  const editorPanel =
    editing && !freestyle
      ? createEditorPanel(document.body, draft, {
          canSave: import.meta.env.DEV,
          current: (meta) => exportLevel(game.build, meta),
          load: loadBoard,
        })
      : null;
  // Device-following prompts (milestone 03): the last device actually used picks the glyphs.
  const devices = createDeviceTracker();
  let padId = '';
  const applyPrompts = () => {
    const usingPad = devices.device === 'pad';
    hud.setPrompts(usingPad ? padFamily(padId) : 'kbm');
    tray.setPad(usingPad);
  };
  const input = attachKeyboardMouse({
    target: view.canvas,
    screenToBoard: view.screenToBoard,
    room: view.room !== null,
    emit: dispatch,
    onActivity: () => {
      if (devices.note('kbm', true)) applyPrompts();
    },
  });
  const pad = createGamepadInput({
    getPads: () => (navigator.getGamepads ? navigator.getGamepads() : []),
    context: () => {
      const b = game.build;
      const held = b.holding?.mode === 'new' ? b.holding.kind : null;
      return {
        holding: b.holding !== null,
        traySlot: held ? level.tray.findIndex((s) => s.kind === held) : -1,
        trayCount: level.tray.length,
        cursor: b.cursor,
        attachPoints: attachPoints(b.allParts(), b.holding?.mode === 'move' ? b.holding.id : null),
        run: game.mode.kind !== 'run' ? null : game.mode.sub === 'paused' ? 'paused' : 'playing',
        room: view.room !== null,
      };
    },
    emit: dispatch,
    onActivity: (meaningful, id) => {
      padId = id;
      if (devices.note('pad', meaningful)) applyPrompts();
    },
  });
  // Gamepad cursor reticle (the ghost marks the cursor while a part is in hand).
  const reticle = document.createElement('div');
  reticle.className = 'pad-cursor';
  reticle.hidden = true;
  ui.appendChild(reticle);
  const fixtureHud =
    import.meta.env.DEV && level.golden
      ? (await import('./dev/fixture-hud.ts')).createFixtureHud(container, level.golden)
      : null;

  // Run-time render state: interpolation buffers and checkpoint hashes of the current run.
  let prev: BodyState[] = [];
  let curr: BodyState[] = [];
  let hashes: Record<string, string> = {};
  let runGeneration = 0;
  showPlayhead = () => {
    prev = curr = game.bodiesAt(game.playhead);
  };
  const scrubber = createScrubber(ui, {
    playPause: () => dispatch({ type: 'runPause' }),
    scrubTo: (step) => dispatch({ type: 'scrubTo', step }),
    slowmo: () => dispatch({ type: 'slowmo' }),
  });
  const timelineState = () => ({
    playhead: game.playhead,
    frontier: game.frontier,
    paused: game.mode.kind === 'run' && game.mode.sub === 'paused',
    slow: game.playSpeed !== 1,
  });

  const drawParts = (): DrawPart[] => [
    ...level.parts.map((spec) => ({ owner: 'level' as const, spec })),
    ...game.build.parts.map((p) => ({ owner: 'player' as const, spec: p.spec })),
  ];

  bus.on('runArming', () => {
    const all = game.build.allParts();
    const goals = all.filter((p) => p.type === 'bell' || p.type === 'cup');
    if (view.room) view.room.beginRun(all, goals);
    else if (view.camera instanceof CameraController) view.camera.beginRun(machineBox(all), goals);
  });
  bus.on('runStarted', () => {
    prev = curr = game.sim?.readBodies() ?? [];
    view.camera.startFollow();
  });
  bus.on('modeChanged', ({ mode }) => {
    tray.setAway(mode === 'run'); // out of the camera's way while the machine runs
    scrubber.show(mode === 'run');
    if (mode !== 'build') return;
    runGeneration += 1;
    hashes = {};
    prev = curr = [];
    view.snapTweens(); // parts snap straight back (feel decision 8)
    view.clearGoals();
    view.camera.endRun();
  });
  const sfx = createSfx();
  bus.on('goalHit', ({ id }) => view.lightGoal(id));
  // Every strike rings and swings the bell, not only the one that fires the goal.
  bus.on('bellStruck', ({ id, speed }) => {
    sfx.bell(speed);
    view.swingBell(id, speed);
  });
  bus.on('placementRefused', ({ reason }) => {
    if (reason === 'trayEmpty') tray.shake();
    else view.shake();
  });

  /** One fixed tick: advances arming, the playhead or the sim, and hashes snapshots. */
  const tick = () => {
    const before = game.sim?.stepCount ?? 0;
    const head = game.playhead;
    game.tick();
    const sim = game.sim;
    if (!sim) return;
    if (game.playhead !== head) {
      prev = curr;
      curr = game.bodiesAt(game.playhead);
    }
    if (sim.stepCount === before) return;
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
    reticle.hidden = !(devices.device === 'pad' && game.mode.kind === 'build' && !b.holding);
    if (!reticle.hidden) {
      const p = view.boardToScreen(b.cursor.x, b.cursor.y);
      const r = ui.getBoundingClientRect();
      reticle.style.left = `${p.x - r.left}px`;
      reticle.style.top = `${p.y - r.top}px`;
    }
    updateMedals();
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
    if (!scrubber.root.hidden) scrubber.update(timelineState());
    fixtureHud?.update(game.sim?.stepCount ?? 0, hashes);
  };

  // Fixed-step accumulator loop: game ticks at 120 Hz, rendering at display rate.
  let acc = 0;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, MAX_STEPS_PER_FRAME * SIM_DT);
    last = now;
    acc += game.mode.kind === 'run' ? dt * game.playSpeed : dt; // slow motion scales time
    input.update(dt);
    pad.update(dt);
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
          ...(view.room ? { z: p.spec.z ?? 0, yaw: p.spec.yaw ?? 0 } : {}),
          ...('hw' in p.spec ? { hw: p.spec.hw, hh: p.spec.hh } : {}),
          ...('r' in p.spec ? { r: p.spec.r } : {}),
        })),
        levelParts: level.parts.length,
        editor: editorPanel ? { active: true, ...editorPanel.meta() } : null,
        freestyle: freestyle ? { active: true } : null,
        screen: freestyle ? 'freestyle' : editing ? 'editor' : 'level',
        medals: inGarage ? progress.medals(level.id) : null,
        spectacle: game.sim ? game.sim.spectacle() : null,
        progress: progress.solved(),
        activeDevice: devices.device,
        trayHidden: tray.away,
        space: level.space ?? '2.5d',
        focus: view.room
          ? { current: view.room.focusName, list: view.room.focus.map((f) => f.name) }
          : null,
        timeline: game.mode.kind === 'run' ? timelineState() : null,
        cursor: { x: Math.round(game.build.cursor.x), y: Math.round(game.build.cursor.y) },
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
          kind: game.build.allParts().find((p) => p.id === id)!.type,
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
          shot: view.camera.director.shot.kind,
          angle: view.camera.mode === 'director' ? view.camera.director.shot.angle : 0,
          cuts: view.camera.director.cuts,
          cutTimes: view.camera.director.cutTimes.map(round),
        },
        bodies: curr
          .filter((s) => s.dynamic)
          .map((s) => ({
            id: s.id,
            x: round(s.x * MM_PER_M),
            y: round(s.y * MM_PER_M),
            ...(view.room ? { z: round(s.z * MM_PER_M) } : {}),
          })),
      });
    };
    window.advanceTime = (ms: number) => {
      const speed = game.mode.kind === 'run' ? game.playSpeed : 1;
      const ticks = Math.round((ms / 1000 / SIM_DT) * speed);
      for (let i = 0; i < ticks; i++) tick();
      render(1, ms / 1000);
    };
    window.boardToScreen = (x, y, z) => view.boardToScreen(x, y, z);
  }
}

boot().catch((err) => {
  console.error('Boot failed', err);
});
