// Auto-framed camera: zoom-to-cursor, 45° rotate steps, optional orbit, catastrophe follow (§3).
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Rect } from '../city/CityGenerator';
import { clamp, damp, dampAngle, easeInOutCubic } from '../core/math';
import { CAMERA_FOLLOW_FRACTION, CAMERA_FOV, CAMERA_PITCH_DEG, CAMERA_YAW_DEG, ZOOM_MAX, ZOOM_MIN } from '../data/tuning';

const DEG = Math.PI / 180;

export class CameraRig {
  readonly camera: PerspectiveCamera;
  readonly target = new Vector3();
  yaw = CAMERA_YAW_DEG * DEG;
  pitch = CAMERA_PITCH_DEG * DEG;
  distance = 100;

  private goalTarget = new Vector3();
  private goalYaw = this.yaw;
  private goalPitch = this.pitch;
  private goalDistance = 100;
  private homeTarget = new Vector3();
  private homeDistance = 100;
  fitDistance = 100;
  private bounds: Rect = { x0: -50, z0: -50, x1: 50, z1: 50 };

  private followPoint = new Vector3();
  private followWeight = 0;
  private followGoal = 0;

  private intro: { t: number; dur: number; fromDist: number; fromYaw: number; fromPitch: number } | null = null;
  orbitMode = false;
  shakeEnabled = true;
  private shake = 0;
  private tmp = new Vector3();

  constructor() {
    this.camera = new PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.5, 1500);
  }

  frameCity(bounds: Rect, cityCenter: { x: number; z: number }): void {
    this.bounds = bounds;
    const bx = (bounds.x0 + bounds.x1) / 2;
    const bz = (bounds.z0 + bounds.z1) / 2;
    this.homeTarget.set(MathUtils.lerp(cityCenter.x, bx, 0.3), 0, MathUtils.lerp(cityCenter.z, bz, 0.3));
    const w = bounds.x1 - bounds.x0;
    const d = bounds.z1 - bounds.z0;
    const radius = Math.hypot(w, d) / 2;
    const vfov = CAMERA_FOV * DEG;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    // the city is flat: a slightly smaller radius frames it nicely from 55° above
    this.fitDistance = (radius * 0.78) / Math.sin(Math.min(vfov, hfov) / 2);
    this.homeDistance = this.fitDistance * 0.72;
    this.home(true);
  }

  home(instant = false): void {
    this.goalTarget.copy(this.homeTarget);
    this.goalYaw = this.nearestYaw(CAMERA_YAW_DEG * DEG);
    this.goalPitch = CAMERA_PITCH_DEG * DEG;
    this.goalDistance = this.homeDistance;
    if (instant) {
      this.target.copy(this.goalTarget);
      this.yaw = this.goalYaw;
      this.pitch = this.goalPitch;
      this.distance = this.goalDistance;
    }
  }

  private nearestYaw(base: number): number {
    // keep the current winding so "home" doesn't spin around twice
    let y = base;
    while (y - this.yaw > Math.PI) y -= Math.PI * 2;
    while (y - this.yaw < -Math.PI) y += Math.PI * 2;
    return y;
  }

  startIntro(duration = 4): void {
    this.home(true);
    this.intro = { t: 0, dur: duration, fromDist: this.homeDistance * 2.1, fromYaw: this.yaw - 70 * DEG, fromPitch: 78 * DEG };
  }

  get inIntro(): boolean {
    return this.intro !== null;
  }

  rotateStep(dir: 1 | -1): void {
    this.goalYaw += (dir * Math.PI) / 4;
  }

  zoomStep(dir: 1 | -1): void {
    this.goalDistance = clamp(this.goalDistance * (dir > 0 ? 0.8 : 1.25), this.fitDistance * ZOOM_MIN, this.fitDistance * ZOOM_MAX);
  }

  /** Wheel zoom toward the ground point under the cursor (doubles as panning). */
  zoomAt(deltaY: number, groundPoint: Vector3 | null): void {
    const old = this.goalDistance;
    const factor = Math.exp(clamp(deltaY, -300, 300) * 0.0015);
    this.goalDistance = clamp(old * factor, this.fitDistance * ZOOM_MIN, this.fitDistance * ZOOM_MAX);
    if (groundPoint && this.goalDistance < old) {
      const f = 1 - this.goalDistance / old;
      this.goalTarget.x += (groundPoint.x - this.goalTarget.x) * f;
      this.goalTarget.z += (groundPoint.z - this.goalTarget.z) * f;
    } else if (this.goalDistance > old) {
      // zooming out drifts back toward home
      const f = (this.goalDistance - old) / Math.max(1, this.fitDistance * ZOOM_MAX - old);
      this.goalTarget.lerp(this.homeTarget, clamp(f, 0, 1));
    }
    this.clampTarget();
  }

  orbitDrag(dx: number, dy: number): void {
    this.goalYaw -= dx * 0.006;
    this.goalPitch = clamp(this.goalPitch + dy * 0.004, 30 * DEG, 82 * DEG);
  }

  /** Pan by dragging (screen pixels → ground metres). */
  panDrag(dx: number, dy: number): void {
    const k = this.distance * 0.0016;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    this.goalTarget.x -= (dx * cos + dy * sin) * k;
    this.goalTarget.z -= (-dx * sin + dy * cos) * k;
    this.clampTarget();
  }

  private clampTarget(): void {
    this.goalTarget.x = clamp(this.goalTarget.x, this.bounds.x0, this.bounds.x1);
    this.goalTarget.z = clamp(this.goalTarget.z, this.bounds.z0, this.bounds.z1);
    this.goalTarget.y = 0;
  }

  /** During a catastrophe the camera eases 20% toward it. */
  setFollow(p: { x: number; z: number } | null): void {
    if (p) {
      this.followPoint.set(p.x, 0, p.z);
      this.followGoal = 1;
    } else {
      this.followGoal = 0;
    }
  }

  addShake(strength: number): void {
    if (this.shakeEnabled) this.shake = Math.min(1.2, this.shake + strength);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    if (this.orbitMode) this.goalYaw += dt * 0.08;
    this.target.x = damp(this.target.x, this.goalTarget.x, 6, dt);
    this.target.z = damp(this.target.z, this.goalTarget.z, 6, dt);
    this.yaw = dampAngle(this.yaw, this.goalYaw, 6, dt);
    this.pitch = damp(this.pitch, this.goalPitch, 6, dt);
    this.distance = damp(this.distance, this.goalDistance, 6, dt);
    this.followWeight = damp(this.followWeight, this.followGoal, 2, dt);

    let yaw = this.yaw;
    let pitch = this.pitch;
    let dist = this.distance;
    if (this.intro) {
      this.intro.t += dt;
      const k = easeInOutCubic(Math.min(1, this.intro.t / this.intro.dur));
      yaw = MathUtils.lerp(this.intro.fromYaw, this.yaw, k);
      pitch = MathUtils.lerp(this.intro.fromPitch, this.pitch, k);
      dist = MathUtils.lerp(this.intro.fromDist, this.distance, k);
      if (this.intro.t >= this.intro.dur) this.intro = null;
    }

    const t = this.tmp.copy(this.target);
    if (this.followWeight > 0.001) t.lerp(this.followPoint, this.followWeight * CAMERA_FOLLOW_FRACTION);
    const cp = Math.cos(pitch);
    this.camera.position.set(t.x + Math.sin(yaw) * cp * dist, Math.sin(pitch) * dist, t.z + Math.cos(yaw) * cp * dist);
    if (this.shake > 0.001) {
      const s = this.shake * 0.6;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    this.camera.lookAt(t);
  }
}
