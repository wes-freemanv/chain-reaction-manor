// Room camera (milestone 12, ADR-0003). Building starts from above and moves between the
// level's focus areas; the player can pan, zoom and orbit within limits, but never fly free.
// During a run the milestone 08 director frames the action on the floor plan (x, z) and cuts
// between three-quarter angles; Reset eases back to the build view. Render-only.
import * as THREE from 'three';
import type { PartSpec } from '../sim/parts.ts';
import type { RoomBounds, FocusArea } from '../levels/types.ts';
import { springStep, type CameraTarget } from './camera-math.ts';
import { ANGLES, createDirector } from './director.ts';

const FOV_DEG = 40;
const TAN_HALF_FOV = Math.tan(((FOV_DEG / 2) * Math.PI) / 180);
const DEG = Math.PI / 180;
/** Build view looks down at this pitch; orbit limits (degrees). */
const BUILD_PITCH = 70;
const PITCH_MIN = 35;
const PITCH_MAX = 85;
const YAW_LIMIT = 60;
/** Orbit degrees per dragged pixel. */
const ORBIT_DEG_PER_PX = 0.25;
/** Runs are filmed from three-quarter views: the director's angles, widened. */
const RUN_PITCH = 38;
const RUN_YAW_SCALE = 2.5;
const DIST_MIN = 0.6;
const DIST_MAX = 9;
/** Bodies slower than this are ignored by the director, m/s. */
const MIN_SPEED = 0.05;
/** Static boxes larger than this (floors) don't count toward the master shot, mm. */
const FIT_IGNORE_HALF_MM = 1200;
const SPRING = { director: 2.2, return: 3.5, manual: 14 } as const;

interface Pose {
  x: number;
  y: number;
  z: number;
  dist: number;
  yaw: number;
  pitch: number;
}

type Mode = 'manual' | 'director' | 'return';

export interface RoomBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  dynamic?: boolean;
}

const mmToM = (v: number) => v / 1000;

export class RoomCamera {
  readonly camera: THREE.PerspectiveCamera;
  readonly isRoom = true;
  mode: Mode = 'manual';
  readonly focus: readonly FocusArea[];
  focusIndex = 0;
  /** Shown pose and its target; springs ease between them. */
  private pose: Pose;
  private target: Pose;
  private vel: Pose = { x: 0, y: 0, z: 0, dist: 0, yaw: 0, pitch: 0 };
  private buildTarget: Pose;
  private manualOverride = false;
  private clock = 0;
  private goals: { x: number; y: number }[] = [];
  private actionY = 0;
  readonly director;
  private readonly bounds: RoomBounds;

  constructor(bounds: RoomBounds, focus: readonly FocusArea[]) {
    this.bounds = bounds;
    this.focus = focus.length
      ? focus
      : [{ name: 'Room', x: 0, y: 0, z: 0, size: Math.max(bounds.maxX - bounds.minX, 1000) }];
    this.camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.05, 60);
    this.director = createDirector({
      bounds: {
        minX: mmToM(bounds.minX),
        maxX: mmToM(bounds.maxX),
        minY: mmToM(bounds.minZ),
        maxY: mmToM(bounds.maxZ),
      },
      minHalfHeight: 0.5,
      maxHalfHeight: 3,
      aspect: 1,
      minSpeed: MIN_SPEED,
    });
    this.pose = this.focusPose(0);
    this.target = { ...this.pose };
    this.buildTarget = { ...this.pose };
    this.apply();
  }

  /** The current focus area's name (text hook, focus bar). */
  get focusName(): string {
    return this.focus[this.focusIndex].name;
  }

  /** Height of the current focus area, mm: pointer rays meet this horizontal plane. */
  get pickHeight(): number {
    return this.focus[this.focusIndex].y;
  }

  /** Text-hook framing: x and z of the look-at point, and the distance as the "zoom". */
  get view(): CameraTarget {
    return { x: this.pose.x, y: this.pose.z, halfHeight: this.pose.dist };
  }

  /** Shown angle relative to the build view, degrees. */
  get angle(): { yaw: number; pitch: number } {
    return { yaw: this.pose.yaw, pitch: this.pose.pitch - BUILD_PITCH };
  }

  private focusPose(i: number): Pose {
    const f = this.focus[i];
    const halfM = mmToM(f.size) / 2;
    return {
      x: mmToM(f.x),
      y: mmToM(f.y),
      z: mmToM(f.z),
      dist: Math.min(DIST_MAX, Math.max(DIST_MIN, (halfM / TAN_HALF_FOV) * 1.05)),
      yaw: 0,
      pitch: BUILD_PITCH,
    };
  }

  setAspect(aspect: number): void {
    this.director.setAspect(aspect);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Jump to the next (dir 1) or previous focus area; the view eases there. */
  nextFocus(dir: 1 | -1): void {
    this.takeManual();
    this.focusIndex = (this.focusIndex + dir + this.focus.length) % this.focus.length;
    this.target = this.focusPose(this.focusIndex);
  }

  /** Pan by mm, relative to the screen: dx right, dy away from the viewer. */
  pan(dxMm: number, dyMm: number): void {
    this.takeManual();
    const yaw = this.target.yaw * DEG;
    const dx = mmToM(dxMm);
    const dy = mmToM(dyMm);
    const b = this.bounds;
    this.target.x = clamp(
      this.target.x + dx * Math.cos(yaw) - dy * Math.sin(yaw),
      mmToM(b.minX),
      mmToM(b.maxX),
    );
    this.target.z = clamp(
      this.target.z - dx * Math.sin(yaw) - dy * Math.cos(yaw),
      mmToM(b.minZ),
      mmToM(b.maxZ),
    );
  }

  zoom(notches: number): void {
    this.takeManual();
    this.target.dist = clamp(this.target.dist * 1.12 ** notches, DIST_MIN, DIST_MAX);
  }

  /** Middle-drag: turn around the look-at point and tip up or down, within limits. */
  orbit(dxPx: number, dyPx: number): void {
    this.takeManual();
    this.target.yaw = clamp(this.target.yaw - dxPx * ORBIT_DEG_PER_PX, -YAW_LIMIT, YAW_LIMIT);
    this.target.pitch = clamp(this.target.pitch + dyPx * ORBIT_DEG_PER_PX, PITCH_MIN, PITCH_MAX);
  }

  /** Run arming: remember the build view and cut to the director's master shot. */
  beginRun(parts: readonly PartSpec[], goals: readonly PartSpec[]): void {
    this.buildTarget = { ...this.target };
    this.manualOverride = false;
    this.mode = 'director';
    this.goals = goals.map((g) => ({ x: mmToM(g.x), y: mmToM(g.z ?? 0) }));
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let ySum = 0;
    let n = 0;
    for (const p of parts) {
      const big = p.type === 'static-box' && Math.max(p.hw, p.hd ?? 0) > FIT_IGNORE_HALF_MM;
      if (big) continue;
      const r = p.type === 'ball' ? p.r : 'hw' in p ? Math.max(p.hw, p.hh) : 150;
      minX = Math.min(minX, p.x - r);
      maxX = Math.max(maxX, p.x + r);
      minZ = Math.min(minZ, (p.z ?? 0) - r);
      maxZ = Math.max(maxZ, (p.z ?? 0) + r);
      ySum += p.y;
      n += 1;
    }
    if (n === 0) [minX, maxX, minZ, maxZ] = [-1000, 1000, -1000, 1000];
    this.actionY = n ? mmToM(ySum / n) : this.target.y;
    const shot = this.director.start(this.clock, {
      minX: mmToM(minX),
      maxX: mmToM(maxX),
      minY: mmToM(minZ),
      maxY: mmToM(maxZ),
    });
    this.cutTo(this.shotPose(shot.target, shot.angle));
  }

  startFollow(): void {
    if (!this.manualOverride) this.mode = 'director';
  }

  endRun(): void {
    this.manualOverride = false;
    this.mode = 'return';
    this.target = { ...this.buildTarget };
  }

  private shotPose(t: CameraTarget, angle: number): Pose {
    const a = ANGLES[angle];
    return {
      x: t.x,
      y: this.actionY,
      z: t.y,
      dist: clamp((t.halfHeight / TAN_HALF_FOV) * 1.1, DIST_MIN, DIST_MAX),
      yaw: a.yaw * RUN_YAW_SCALE,
      pitch: RUN_PITCH + a.pitch,
    };
  }

  private cutTo(p: Pose): void {
    this.pose = { ...p };
    this.target = { ...p };
    this.vel = { x: 0, y: 0, z: 0, dist: 0, yaw: 0, pitch: 0 };
    this.apply();
  }

  update(dt: number, bodies: readonly RoomBody[] = []): void {
    this.clock += dt;
    if (this.mode === 'director') {
      // The director works on the floor plan: (x, z) as its (x, y).
      const plan = bodies
        .filter((b) => b.dynamic !== false)
        .map((b) => ({ x: b.x, y: b.z, vx: b.vx, vy: b.vz }));
      let wy = 0;
      let w = 0;
      for (const b of bodies) {
        const s = Math.hypot(b.vx, b.vy, b.vz);
        if (b.dynamic === false || s < MIN_SPEED) continue;
        wy += b.y * s;
        w += s;
      }
      if (w > 0) this.actionY += (wy / w - this.actionY) * Math.min(1, dt * 1.5);
      const r = this.director.update(this.clock, dt, plan, this.goals);
      const next = this.shotPose(r.shot.target, r.shot.angle);
      if (r.cut) {
        this.cutTo(next);
        return;
      }
      this.target = next;
    }
    const omega = SPRING[this.mode];
    for (const k of ['x', 'y', 'z', 'dist', 'yaw', 'pitch'] as const)
      [this.pose[k], this.vel[k]] = springStep(
        this.pose[k],
        this.vel[k],
        this.target[k],
        omega,
        dt,
      );
    if (this.mode === 'return' && Math.abs(this.pose.x - this.target.x) < 1e-3)
      this.mode = 'manual';
    this.apply();
  }

  private takeManual(): void {
    if (this.mode === 'director') this.manualOverride = true;
    if (this.mode !== 'manual') this.target = { ...this.target, yaw: 0, pitch: BUILD_PITCH };
    this.mode = 'manual';
  }

  private apply(): void {
    const { x, y, z, dist, yaw, pitch } = this.pose;
    const cp = Math.cos(pitch * DEG);
    this.camera.position.set(
      x + dist * cp * Math.sin(yaw * DEG),
      y + dist * Math.sin(pitch * DEG),
      z + dist * cp * Math.cos(yaw * DEG),
    );
    this.camera.lookAt(x, y, z);
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
