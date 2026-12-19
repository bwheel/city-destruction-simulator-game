// Closed-loop track splines (trains, maglev, site loops). Pure math.

export interface TrackData {
  id: string;
  /** closed polyline, roughly 1 m spacing (last point connects to the first) */
  xs: number[];
  zs: number[];
  /** cumulative length at each point */
  cum: number[];
  length: number;
  y: number;
  elevated: boolean;
}

/** Rounded rectangle loop, counter-clockwise seen from above, sampled every `step` metres. */
export function roundedRectLoop(id: string, cx: number, cz: number, hx: number, hz: number, r: number, y = 0, elevated = false, step = 1): TrackData {
  const xs: number[] = [];
  const zs: number[] = [];
  const push = (x: number, z: number): void => {
    xs.push(cx + x);
    zs.push(cz + z);
  };
  const seg = (x0: number, z0: number, x1: number, z1: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i < n; i++) push(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n);
  };
  const arc = (ax: number, az: number, a0: number): void => {
    const len = (Math.PI / 2) * r;
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i < n; i++) {
      const a = a0 + ((Math.PI / 2) * i) / n;
      push(ax + Math.cos(a) * r, az + Math.sin(a) * r);
    }
  };
  // start bottom edge (z = -hz) going +x, then up the right side, etc.
  seg(-hx + r, -hz, hx - r, -hz);
  arc(hx - r, -hz + r, -Math.PI / 2);
  seg(hx, -hz + r, hx, hz - r);
  arc(hx - r, hz - r, 0);
  seg(hx - r, hz, -hx + r, hz);
  arc(-hx + r, hz - r, Math.PI / 2);
  seg(-hx, hz - r, -hx, -hz + r);
  arc(-hx + r, -hz + r, Math.PI);
  return finishTrack(id, xs, zs, y, elevated);
}

export function finishTrack(id: string, xs: number[], zs: number[], y: number, elevated: boolean): TrackData {
  const cum: number[] = [0];
  for (let i = 1; i < xs.length; i++) cum.push(cum[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, zs[i]! - zs[i - 1]!));
  const n = xs.length;
  const length = cum[n - 1]! + Math.hypot(xs[0]! - xs[n - 1]!, zs[0]! - zs[n - 1]!);
  return { id, xs, zs, cum, length, y, elevated };
}

export function wrapS(t: TrackData, s: number): number {
  const L = t.length;
  return ((s % L) + L) % L;
}

function segmentIndex(t: TrackData, s: number): number {
  // binary search for the last cum <= s
  let lo = 0;
  let hi = t.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (t.cum[mid]! <= s) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export interface TrackPoint {
  x: number;
  z: number;
  /** heading as yaw (rotation about Y so that local +Z points along travel) */
  yaw: number;
}

export function pointAt(t: TrackData, sIn: number, out: TrackPoint = { x: 0, z: 0, yaw: 0 }): TrackPoint {
  const s = wrapS(t, sIn);
  const i = segmentIndex(t, s);
  const j = (i + 1) % t.xs.length;
  const segStart = t.cum[i]!;
  const segLen = (j === 0 ? t.length : t.cum[j]!) - segStart;
  const f = segLen > 0 ? (s - segStart) / segLen : 0;
  const x0 = t.xs[i]!;
  const z0 = t.zs[i]!;
  const x1 = t.xs[j]!;
  const z1 = t.zs[j]!;
  out.x = x0 + (x1 - x0) * f;
  out.z = z0 + (z1 - z0) * f;
  out.yaw = Math.atan2(x1 - x0, z1 - z0);
  return out;
}

/** Nearest arc-length position to (x, z), and its distance. */
export function nearestS(t: TrackData, x: number, z: number): { s: number; dist: number } {
  let best = Infinity;
  let bestS = 0;
  const n = t.xs.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = t.xs[i]!;
    const az = t.zs[i]!;
    const bx = t.xs[j]!;
    const bz = t.zs[j]!;
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let f = ((x - ax) * dx + (z - az) * dz) / len2;
    f = Math.max(0, Math.min(1, f));
    const px = ax + dx * f;
    const pz = az + dz * f;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) {
      best = d;
      bestS = t.cum[i]! + Math.sqrt(len2) * f;
    }
  }
  return { s: wrapS(t, bestS), dist: best };
}

/** Forward distance along the loop from a to b (0..length). */
export function forwardDist(t: TrackData, a: number, b: number): number {
  return wrapS(t, b - a);
}
