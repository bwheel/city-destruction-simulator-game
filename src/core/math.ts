// Reusable temp objects, easing and springs. Import temps; never keep references across calls.
import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';

export const TMP = {
  v1: new Vector3(),
  v2: new Vector3(),
  v3: new Vector3(),
  v4: new Vector3(),
  q1: new Quaternion(),
  q2: new Quaternion(),
  m1: new Matrix4(),
  m2: new Matrix4(),
  m3: new Matrix4(),
  e1: new Euler(),
  c1: new Color(),
  c2: new Color(),
};

export const UP = new Vector3(0, 1, 0);
export const ZERO_SCALE = new Matrix4().makeScale(0, 0, 0);

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};
export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;

/** Exponential approach: frame-rate independent smoothing. */
export function damp(current: number, target: number, rate: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-rate * dt));
}

/** Shortest-path angle lerp. */
export function dampAngle(current: number, target: number, rate: number, dt: number): number {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return current + d * (1 - Math.exp(-rate * dt));
}

/** Build a part-local matrix from position, euler rotation and scale. */
export function composeLocal(out: Matrix4, p: readonly number[], s: readonly number[], r?: readonly number[]): Matrix4 {
  TMP.v1.set(p[0]!, p[1]!, p[2]!);
  if (r) TMP.q1.setFromEuler(TMP.e1.set(r[0]!, r[1]!, r[2]!));
  else TMP.q1.identity();
  TMP.v2.set(s[0]!, s[1]!, s[2]!);
  return out.compose(TMP.v1, TMP.q1, TMP.v2);
}

/** Damped spring for squash-and-wobble. Returns displacement for time since hit. */
export function wobbleAt(t: number, duration: number, amp: number): number {
  if (t >= duration) return 0;
  const k = t / duration;
  return amp * Math.sin(k * Math.PI * 3) * (1 - k);
}
