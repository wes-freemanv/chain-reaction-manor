// Three.js presentation layer. Reads build state and sim snapshots; never mutates them.
// Build mode draws parts from their specs (with an ~80 ms rotation tween, feel decision 6),
// plus the translucent ghost (feel decision 3) and refusal shake (feel decision 4).
// Run mode draws bodies interpolated between the last two sim steps.
import * as THREE from 'three';
import type { PartSpec } from '../sim/parts.ts';
import type { BodyState } from '../sim/sim.ts';
import { BOX_HALF_DEPTH_MM, MM_PER_M } from '../sim/constants.ts';
import { CameraController } from './camera.ts';
import { RoomCamera } from './room-camera.ts';
import type { FocusArea, RoomBounds } from '../levels/types.ts';
import { MATERIAL_LOOKS } from './materials.ts';
import { localShapes } from '../sim/shapes.ts';

export interface DrawPart {
  owner: 'level' | 'player';
  spec: PartSpec;
}

export interface BuildFrame {
  parts: readonly DrawPart[];
  ghost: PartSpec | null;
  ghostValid: boolean;
  /** Part hidden because it is being dragged (the ghost stands in for it). */
  hiddenId: number | null;
  hoverId: number | null;
  selectionId: number | null;
}

export interface SceneView {
  readonly canvas: HTMLCanvasElement;
  readonly camera: CameraController | RoomCamera;
  /** Rooms (milestone 12): the room camera (same object as `camera`), else null. */
  readonly room: RoomCamera | null;
  renderBuild(frame: BuildFrame, dt: number): void;
  renderRun(
    parts: readonly DrawPart[],
    prev: readonly BodyState[],
    curr: readonly BodyState[],
    alpha: number,
    dt: number,
  ): void;
  /** A bell was struck: it swings, harder for a harder hit (playtest 2026-12-01). */
  swingBell(id: number, speed: number): void;
  /** Light a goal that fired (stays lit until clearGoals). */
  lightGoal(id: number): void;
  clearGoals(): void;
  /** Refusal feedback: shake the ghost, or the selected part. */
  shake(): void;
  /** Jump every rotation tween to its target (used on Reset: instant snap back). */
  snapTweens(): void;
  /** Client px -> board mm. In rooms: the point on the current focus area's height plane,
   * as (x, y = that height, z). */
  screenToBoard(clientX: number, clientY: number): { x: number; y: number; z?: number } | null;
  boardToScreen(xMm: number, yMm: number, zMm?: number): { x: number; y: number };
  dispose(): void;
}

const COLORS = {
  background: 0x2a1f17,
  backWall: 0x3b2c20,
  levelStatic: 0x6b4a32,
  plank: 0xc8955a,
  box: 0xf1e4c8,
  ball: 0xb8bcc4,
  ghostOk: 0x4caf50,
  ghostBad: 0xe53935,
  hover: 0x2a1a08,
  selected: 0x5a3a10,
  brass: 0xf0c050,
  /** Goals glow softly at rest so they read as targets, and brightly once fired. */
  goalIdle: 0x3a2800,
  goalLit: 0xa06a00,
} as const;

/** Level static boxes wider than this (half-width, mm) are floors and draw darker. */
const FLOOR_HALF_MM = 1200;
const ROTATE_TWEEN_S = 0.08;
const SHAKE_S = 0.22;
const SHAKE_AMPLITUDE_M = 0.014;
const DEG = Math.PI / 180;
const m = (mm: number) => mm / MM_PER_M;

/** Mesh identity: geometry plus material, so a material swap rebuilds the part's look. */
const geometryKey = (s: PartSpec) =>
  (s.type === 'ball'
    ? `ball:${s.r}`
    : s.type === 'box' || s.type === 'static-box'
      ? `${s.type}:${s.hw}x${s.hh}x${s.hd ?? '-'}`
      : s.type) + `:${s.mat ?? '-'}`;

/** A bell silhouette (lathe) that fits inside the bell's physics box. */
function bellGeometry(hwMm: number, hhMm: number): THREE.BufferGeometry {
  const w = m(hwMm);
  const h = m(hhMm) * 2;
  const pts = [
    [0, h],
    [w * 0.18, h],
    [w * 0.2, h * 0.9],
    [w * 0.45, h * 0.82],
    [w * 0.62, h * 0.55],
    [w * 0.72, h * 0.25],
    [w, h * 0.06],
    [w, 0],
    [0, 0],
  ].map(([x, y]) => new THREE.Vector2(x, y - h / 2));
  return new THREE.LatheGeometry(pts, 32);
}

/** One group per part, built from the part's local shapes (sim/shapes.ts). */
function makeObject(s: PartSpec, material: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  for (const shape of localShapes(s)) {
    const geometry =
      shape.kind === 'circle'
        ? new THREE.SphereGeometry(m(shape.r), 32, 16)
        : s.type === 'bell'
          ? bellGeometry(shape.hw, shape.hh)
          : new THREE.BoxGeometry(
              m(shape.hw) * 2,
              m(shape.hh) * 2,
              m(shape.hd ?? BOX_HALF_DEPTH_MM) * 2,
            );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(m(shape.x), m(shape.y), 0);
    if (shape.kind === 'box') mesh.rotation.z = shape.rot * DEG;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function colorFor(p: DrawPart): number {
  if (p.spec.type === 'bell' || p.spec.type === 'cup') return COLORS.brass;
  if (p.spec.type === 'ball') return COLORS.ball;
  if (p.spec.type === 'box') return COLORS.box;
  return p.owner === 'player' ? COLORS.plank : COLORS.levelStatic;
}

interface Entry {
  obj: THREE.Group;
  material: THREE.MeshStandardMaterial;
  key: string;
  /** Resting emissive colour (material glow); hover/selection override it. */
  baseEmissive: number;
  /** Displayed rotation (deg, float) and the tween toward the spec's rotation. */
  shown: number;
  from: number;
  to: number;
  t: number;
}

/** Advances a rotation tween toward `targetDeg` along the shortest arc. Returns degrees. */
function tweenRotation(e: Entry, targetDeg: number, dt: number): number {
  const wrapped = e.shown + ((((targetDeg - e.shown) % 360) + 540) % 360) - 180;
  if (Math.abs(wrapped - e.to) > 1e-6) {
    e.from = e.shown;
    e.to = wrapped;
    e.t = 0;
  }
  e.t = Math.min(1, e.t + dt / ROTATE_TWEEN_S);
  const k = 1 - (1 - e.t) ** 3; // ease-out cubic
  e.shown = e.from + (e.to - e.from) * k;
  return e.shown;
}

/** Rooms (milestone 12): bounds and focus areas switch the view to the room camera. */
export interface RoomView {
  bounds: RoomBounds;
  focus: readonly FocusArea[];
}

export function createSceneView(container: HTMLElement, roomView?: RoomView): SceneView {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.background);
  const room = roomView ? new RoomCamera(roomView.bounds, roomView.focus) : null;
  const camera = room ?? new CameraController();

  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x3a2a1e, 1.2));
  const sun = new THREE.DirectionalLight(0xffd9a0, 2);
  sun.position.set(2, 5, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -1 });
  scene.add(sun);

  if (roomView) {
    // Rooms: light from high above the front, and two walls (back and left) so the room reads
    // as a place; the front and right walls exist in physics only, out of the camera's way.
    const b = roomView.bounds;
    sun.position.set(1.5, 6, 3);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, far: 20 });
    const wallMat = new THREE.MeshStandardMaterial({ color: COLORS.backWall, roughness: 0.95 });
    const w = m(b.maxX - b.minX);
    const d = m(b.maxZ - b.minZ);
    const h = m(b.maxY);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    back.position.set(m(b.minX + b.maxX) / 2, h / 2, m(b.minZ));
    const leftMat = wallMat.clone();
    leftMat.color.multiplyScalar(0.85);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(d, h), leftMat);
    left.position.set(m(b.minX), h / 2, m(b.minZ + b.maxZ) / 2);
    left.rotation.y = Math.PI / 2;
    for (const wall of [back, left]) {
      wall.receiveShadow = true;
      scene.add(wall);
    }
  } else {
    // A dim back wall behind the board gives depth and catches shadows. It starts at floor
    // level so the floor's own shadow doesn't paint a dark band below the board.
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7),
      new THREE.MeshStandardMaterial({ color: COLORS.backWall, roughness: 0.95 }),
    );
    backWall.position.set(0, 3.5, -0.35); // spans y = 0 .. 7
    backWall.receiveShadow = true;
    scene.add(backWall);
  }

  const entries = new Map<number, Entry>();
  const litGoals = new Set<number>();
  /** Bell swings: amplitude (radians) and time since the strike, s. */
  const swings = new Map<number, { amp: number; t: number }>();
  const SWING_MAX_RAD = 0.35;
  const SWING_DECAY_S = 0.9;
  const SWING_HZ = 3.2;
  const swingAngle = (id: number, dt: number): number => {
    const s = swings.get(id);
    if (!s) return 0;
    s.t += dt;
    if (s.t > SWING_DECAY_S * 3) {
      swings.delete(id);
      return 0;
    }
    return s.amp * Math.exp(-s.t / SWING_DECAY_S) * Math.sin(s.t * SWING_HZ * 2 * Math.PI);
  };
  const restingGlow = (id: number, e: Entry) =>
    litGoals.has(id) ? COLORS.goalLit : e.baseEmissive;
  let ghost: Entry | null = null;
  let shakeLeft = 0;
  let shakeClock = 0;

  function newEntry(spec: PartSpec, material: THREE.MeshStandardMaterial): Entry {
    const obj = makeObject(spec, material);
    scene.add(obj);
    return {
      obj,
      material,
      key: geometryKey(spec),
      baseEmissive: material.emissive.getHex(),
      shown: spec.rot,
      from: spec.rot,
      to: spec.rot,
      t: 1,
    };
  }

  function disposeEntry(e: Entry): void {
    scene.remove(e.obj);
    e.obj.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    e.material.dispose();
  }

  /** Ensures exactly one mesh per part, with matching geometry. */
  function sync(parts: readonly DrawPart[]): void {
    const live = new Set<number>();
    for (const p of parts) {
      live.add(p.spec.id);
      const e = entries.get(p.spec.id);
      if (e && e.key === geometryKey(p.spec)) continue;
      if (e) disposeEntry(e);
      const isGoal = p.spec.type === 'bell' || p.spec.type === 'cup';
      const look = p.spec.mat && !isGoal ? MATERIAL_LOOKS[p.spec.mat] : null;
      // Level props stay a touch darker than the player's parts so the board reads clearly.
      const color = new THREE.Color(look ? look.color : colorFor(p));
      if (look && !look.emissive && p.owner === 'level' && p.spec.type === 'static-box')
        // Rooms: the floor reads darkest, furniture in between, the player's parts brightest.
        color.multiplyScalar(p.spec.hw > FLOOR_HALF_MM ? 0.42 : 0.72);
      const material = new THREE.MeshStandardMaterial({
        color,
        roughness: look ? look.roughness : p.spec.type === 'ball' || isGoal ? 0.3 : 0.8,
        metalness: look ? look.metalness : isGoal ? 0.25 : p.spec.type === 'ball' ? 0.8 : 0,
        transparent: look?.opacity !== undefined,
        opacity: look?.opacity ?? 1,
        emissive: isGoal ? COLORS.goalIdle : (look?.emissive ?? 0x000000),
      });
      entries.set(p.spec.id, newEntry(p.spec, material));
    }
    for (const [id, e] of entries) {
      if (!live.has(id)) {
        disposeEntry(e);
        entries.delete(id);
      }
    }
  }

  function syncGhost(spec: PartSpec | null, valid: boolean): void {
    if (!spec) {
      if (ghost) disposeEntry(ghost);
      ghost = null;
      return;
    }
    if (!ghost || ghost.key !== geometryKey(spec)) {
      if (ghost) disposeEntry(ghost);
      ghost = newEntry(
        spec,
        new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.45, depthWrite: false }),
      );
      ghost.obj.traverse((o) => (o.castShadow = false));
    }
    ghost.material.color.setHex(valid ? COLORS.ghostOk : COLORS.ghostBad);
    ghost.material.emissive.setHex(valid ? 0x0c2a0e : 0x3a0806);
  }

  const shakeOffset = (dt: number): number => {
    if (shakeLeft <= 0) return 0;
    shakeLeft = Math.max(0, shakeLeft - dt);
    shakeClock += dt;
    return SHAKE_AMPLITUDE_M * Math.sin(shakeClock * 70) * (shakeLeft / SHAKE_S);
  };

  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.setAspect(w / h);
  };
  resize();
  window.addEventListener('resize', resize);

  const raycaster = new THREE.Raycaster();
  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  const projected = new THREE.Vector3();

  return {
    canvas,
    camera,
    room,

    renderBuild(frame, dt) {
      sync(frame.parts);
      syncGhost(frame.ghost, frame.ghostValid);
      const shake = shakeOffset(dt);
      for (const p of frame.parts) {
        const e = entries.get(p.spec.id)!;
        const hidden = p.spec.id === frame.hiddenId;
        e.obj.visible = !hidden;
        const deg = tweenRotation(e, p.spec.rot, dt);
        const shakeHere = !frame.ghost && p.spec.id === frame.selectionId ? shake : 0;
        e.obj.position.set(m(p.spec.x) + shakeHere, m(p.spec.y), m(p.spec.z ?? 0));
        // Yaw about the vertical first, then the tilt (milestone 12): Ry * Rz.
        e.obj.rotation.set(0, (p.spec.yaw ?? 0) * DEG, deg * DEG, 'YXZ');
        e.material.emissive.setHex(
          p.spec.id === frame.selectionId
            ? COLORS.selected
            : p.spec.id === frame.hoverId
              ? COLORS.hover
              : restingGlow(p.spec.id, e),
        );
      }
      if (ghost && frame.ghost) {
        const deg = tweenRotation(ghost, frame.ghost.rot, dt);
        ghost.obj.position.set(m(frame.ghost.x) + shake, m(frame.ghost.y), m(frame.ghost.z ?? 0));
        ghost.obj.rotation.set(0, (frame.ghost.yaw ?? 0) * DEG, deg * DEG, 'YXZ');
      }
      camera.update(dt);
      renderer.render(scene, camera.camera);
    },

    renderRun(parts, prev, curr, alpha, dt) {
      sync(parts);
      syncGhost(null, false);
      for (let i = 0; i < curr.length; i++) {
        const b = curr[i];
        const a = prev[i]?.id === b.id ? prev[i] : b;
        const e = entries.get(b.id);
        if (!e) continue;
        e.obj.visible = true;
        e.material.emissive.setHex(restingGlow(b.id, e));
        e.obj.position.set(
          a.x + (b.x - a.x) * alpha,
          a.y + (b.y - a.y) * alpha,
          a.z + (b.z - a.z) * alpha,
        );
        qa.set(a.qx, a.qy, a.qz, a.qw);
        qb.set(b.qx, b.qy, b.qz, b.qw);
        e.obj.quaternion.slerpQuaternions(qa, qb, alpha);
        if (swings.has(b.id)) e.obj.rotateZ(swingAngle(b.id, dt));
      }
      camera.update(dt, curr);
      renderer.render(scene, camera.camera);
    },

    swingBell(id, speed) {
      swings.set(id, { amp: SWING_MAX_RAD * Math.min(1, speed / 2.5), t: 0 });
    },
    lightGoal(id) {
      litGoals.add(id);
    },
    clearGoals() {
      litGoals.clear();
      swings.clear();
    },

    shake() {
      shakeLeft = SHAKE_S;
      shakeClock = 0;
    },

    snapTweens() {
      for (const e of entries.values()) e.t = 1;
      // Rotations are re-read from the specs on the next build frame; resetting `shown` to
      // the run's end pose is unnecessary because entries keep their build-mode angle.
    },

    screenToBoard(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera.camera);
      if (room) {
        // Rooms: the floor-plan point where the ray meets the focus area's height.
        floorPlane.constant = -m(room.pickHeight);
        if (!raycaster.ray.intersectPlane(floorPlane, hit)) return null;
        return { x: hit.x * MM_PER_M, y: room.pickHeight, z: hit.z * MM_PER_M };
      }
      if (!raycaster.ray.intersectPlane(boardPlane, hit)) return null;
      return { x: hit.x * MM_PER_M, y: hit.y * MM_PER_M };
    },

    boardToScreen(xMm, yMm, zMm = 0) {
      const rect = canvas.getBoundingClientRect();
      projected.set(m(xMm), m(yMm), m(zMm)).project(camera.camera);
      return {
        x: rect.left + ((projected.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - projected.y) / 2) * rect.height,
      };
    },

    dispose() {
      window.removeEventListener('resize', resize);
      for (const e of entries.values()) disposeEntry(e);
      if (ghost) disposeEntry(ghost);
      renderer.dispose();
    },
  };
}
