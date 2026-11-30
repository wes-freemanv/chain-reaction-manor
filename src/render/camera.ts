// Camera controller (feel decisions 7–9). Side-on perspective camera looking at the board
// plane. Modes:
//   manual  – build mode; pan/zoom by the player
//   fit     – Run arming: ease to frame the whole machine
//   follow  – during the run: track the moving bodies (speed-weighted), hold when settled
//   return  – after Reset: ease back to the view the player had before Run
// Manual pan/zoom during a run hands control to the player until the next Run.
import * as THREE from 'three';
import {
  followTarget,
  frameBox,
  springStep,
  type CameraTarget,
  type FollowBody,
  type FollowOptions,
} from './camera-math.ts';

const FOV_DEG = 35;
const TAN_HALF_FOV = Math.tan(((FOV_DEG / 2) * Math.PI) / 180);
/** Slight downward look for depth (gameplan: "slight perspective tilt"), as a fraction of zoom. */
const TILT = 0.12;
const SPRING_OMEGA = { fit: 9, follow: 3.5, return: 9, manual: 22 } as const;

export const CAMERA_LIMITS = {
  bounds: { minX: -3, maxX: 3, minY: -0.5, maxY: 3 },
  minHalfHeight: 0.6,
  maxHalfHeight: 2.6,
} as const;

export const DEFAULT_VIEW: CameraTarget = { x: 0, y: 1, halfHeight: 1.7 };

type Mode = 'manual' | 'fit' | 'follow' | 'return';

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  mode: Mode = 'manual';
  /** Current (displayed) framing. */
  view: CameraTarget = { ...DEFAULT_VIEW };
  private target: CameraTarget = { ...DEFAULT_VIEW };
  private vel = { x: 0, y: 0, h: 0 };
  private buildView: CameraTarget = { ...DEFAULT_VIEW };
  private manualOverride = false;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.05, 100);
    this.apply();
  }

  options(): FollowOptions {
    return { ...CAMERA_LIMITS, minSpeed: 0.05, padding: 0.6, aspect: this.camera.aspect };
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Pan by board mm. */
  pan(dxMm: number, dyMm: number): void {
    this.takeManual();
    this.target = this.clamp({
      ...this.target,
      x: this.target.x + dxMm / 1000,
      y: this.target.y + dyMm / 1000,
    });
  }

  /** Zoom by wheel notches (positive = out). */
  zoom(notches: number): void {
    this.takeManual();
    this.target = this.clamp({
      ...this.target,
      halfHeight: this.target.halfHeight * 1.12 ** notches,
    });
  }

  /** Run arming: remember the build view and ease to frame the machine (box in mm). */
  beginRun(box: { minX: number; maxX: number; minY: number; maxY: number }): void {
    this.buildView = { ...this.target };
    this.manualOverride = false;
    this.mode = 'fit';
    this.target = frameBox(box.minX / 1000, box.maxX / 1000, box.minY / 1000, box.maxY / 1000, {
      ...this.options(),
      padding: 0.4,
    });
  }

  startFollow(): void {
    if (!this.manualOverride) this.mode = 'follow';
  }

  /** Reset: ease back to the pre-Run view. */
  endRun(): void {
    this.manualOverride = false;
    this.mode = 'return';
    this.target = { ...this.buildView };
  }

  /** Advance the springs. `bodies` (metres, m/s) drive the follow mode. */
  update(dt: number, bodies: readonly FollowBody[] = []): void {
    if (this.mode === 'follow') {
      const t = followTarget(bodies, this.options());
      if (t) this.target = t; // otherwise hold the last target
    }
    const omega = SPRING_OMEGA[this.mode];
    [this.view.x, this.vel.x] = springStep(this.view.x, this.vel.x, this.target.x, omega, dt);
    [this.view.y, this.vel.y] = springStep(this.view.y, this.vel.y, this.target.y, omega, dt);
    [this.view.halfHeight, this.vel.h] = springStep(
      this.view.halfHeight,
      this.vel.h,
      this.target.halfHeight,
      omega,
      dt,
    );
    if (this.mode === 'return' && Math.abs(this.view.x - this.target.x) < 1e-3)
      this.mode = 'manual';
    this.apply();
  }

  private takeManual(): void {
    if (this.mode === 'fit' || this.mode === 'follow') this.manualOverride = true;
    this.mode = 'manual';
  }

  private clamp(t: CameraTarget): CameraTarget {
    const b = CAMERA_LIMITS.bounds;
    return {
      x: Math.max(b.minX, Math.min(b.maxX, t.x)),
      y: Math.max(b.minY, Math.min(b.maxY, t.y)),
      halfHeight: Math.max(
        CAMERA_LIMITS.minHalfHeight,
        Math.min(CAMERA_LIMITS.maxHalfHeight, t.halfHeight),
      ),
    };
  }

  private apply(): void {
    const { x, y, halfHeight } = this.view;
    const distance = halfHeight / TAN_HALF_FOV;
    this.camera.position.set(x, y + halfHeight * TILT, distance);
    this.camera.lookAt(x, y, 0);
  }
}
