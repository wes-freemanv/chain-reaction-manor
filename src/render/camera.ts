// Camera controller. Side-on perspective camera looking at the board plane. Modes:
//   manual   – build mode; pan/zoom by the player
//   director – during a run (milestone 08): the director picks shots and angles and cuts
//              between them; between cuts the camera eases slowly
//   return   – after Reset: ease gently back to the view the player had before Run
// Manual pan/zoom during a run hands control to the player until the next Run.
import * as THREE from 'three';
import {
  springStep,
  type CameraTarget,
  type FollowBody,
  type FollowOptions,
} from './camera-math.ts';
import { ANGLES, createDirector } from './director.ts';

const FOV_DEG = 35;
const TAN_HALF_FOV = Math.tan(((FOV_DEG / 2) * Math.PI) / 180);
/** Slight downward look for depth (gameplan: "slight perspective tilt"), as a fraction of zoom. */
const TILT = 0.12;
/** Spring rates: slow and gentle during runs and on the way back (milestone 08); manual
 * pan/zoom stays responsive. */
const SPRING_OMEGA = { director: 2.2, return: 3.5, manual: 22 } as const;
const DEG = Math.PI / 180;

export const CAMERA_LIMITS = {
  bounds: { minX: -3, maxX: 3, minY: -0.5, maxY: 3 },
  minHalfHeight: 0.6,
  maxHalfHeight: 2.6,
} as const;

export const DEFAULT_VIEW: CameraTarget = { x: 0, y: 1, halfHeight: 1.7 };

type Mode = 'manual' | 'director' | 'return';

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  mode: Mode = 'manual';
  /** Current (displayed) framing. */
  view: CameraTarget = { ...DEFAULT_VIEW };
  private target: CameraTarget = { ...DEFAULT_VIEW };
  private vel = { x: 0, y: 0, h: 0 };
  private buildView: CameraTarget = { ...DEFAULT_VIEW };
  private manualOverride = false;
  /** Shown camera angle (degrees) and its spring; the build view is yaw 0, pitch 0. */
  angle = { yaw: 0, pitch: 0 };
  private angleVel = { yaw: 0, pitch: 0 };
  private angleTarget = { yaw: 0, pitch: 0 };
  private clock = 0;
  private goals: { x: number; y: number }[] = [];
  readonly director = createDirector({ ...CAMERA_LIMITS, aspect: 1, minSpeed: 0.05 });

  constructor() {
    this.camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.05, 100);
    this.apply();
  }

  options(): FollowOptions {
    return { ...CAMERA_LIMITS, minSpeed: 0.05, padding: 0.6, aspect: this.camera.aspect };
  }

  setAspect(aspect: number): void {
    this.director.setAspect(aspect);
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

  /** Run arming: remember the build view and cut to the director's master shot (mm). */
  beginRun(
    box: { minX: number; maxX: number; minY: number; maxY: number },
    goals: readonly { x: number; y: number }[] = [],
  ): void {
    this.buildView = { ...this.target };
    this.manualOverride = false;
    this.mode = 'director';
    this.goals = goals.map((g) => ({ x: g.x / 1000, y: g.y / 1000 }));
    const shot = this.director.start(this.clock, {
      minX: box.minX / 1000,
      maxX: box.maxX / 1000,
      minY: box.minY / 1000,
      maxY: box.maxY / 1000,
    });
    this.cutTo(shot.target, shot.angle);
  }

  startFollow(): void {
    if (!this.manualOverride) this.mode = 'director';
  }

  /** Reset: ease back to the pre-Run view and the straight build angle. */
  endRun(): void {
    this.manualOverride = false;
    this.mode = 'return';
    this.target = { ...this.buildView };
    this.angleTarget = { yaw: 0, pitch: 0 };
  }

  /** An instant cut: jump to the framing and angle, no easing. */
  private cutTo(target: CameraTarget, angleIndex: number): void {
    this.target = { ...target };
    this.view = { ...target };
    this.vel = { x: 0, y: 0, h: 0 };
    this.angle = { ...ANGLES[angleIndex] };
    this.angleTarget = { ...ANGLES[angleIndex] };
    this.angleVel = { yaw: 0, pitch: 0 };
  }

  /** Advance the springs. `bodies` (metres, m/s) drive the director during a run. */
  update(dt: number, bodies: readonly FollowBody[] = []): void {
    this.clock += dt;
    if (this.mode === 'director') {
      const r = this.director.update(this.clock, dt, bodies, this.goals);
      if (r.cut) {
        this.cutTo(r.shot.target, r.shot.angle);
        this.apply();
        return;
      }
      this.target = { ...r.shot.target };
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
    [this.angle.yaw, this.angleVel.yaw] = springStep(
      this.angle.yaw,
      this.angleVel.yaw,
      this.angleTarget.yaw,
      omega,
      dt,
    );
    [this.angle.pitch, this.angleVel.pitch] = springStep(
      this.angle.pitch,
      this.angleVel.pitch,
      this.angleTarget.pitch,
      omega,
      dt,
    );
    if (
      this.mode === 'return' &&
      Math.abs(this.view.x - this.target.x) < 1e-3 &&
      Math.abs(this.angle.yaw) < 0.05 &&
      Math.abs(this.angle.pitch) < 0.05
    ) {
      this.angle = { yaw: 0, pitch: 0 };
      this.mode = 'manual';
    }
    this.apply();
  }

  private takeManual(): void {
    if (this.mode === 'director') this.manualOverride = true;
    this.mode = 'manual';
    this.angleTarget = { yaw: 0, pitch: 0 }; // the player's own view is the straight one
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
    // Yaw swings the camera sideways, pitch raises it; at yaw 0 / pitch 0 this is exactly the
    // build view, so screen-to-board picking is unchanged.
    this.camera.position.set(
      x + distance * Math.tan(this.angle.yaw * DEG),
      y + halfHeight * TILT + distance * Math.tan(this.angle.pitch * DEG),
      distance,
    );
    this.camera.lookAt(x, y, 0);
  }
}
