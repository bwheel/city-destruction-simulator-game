// §5.3 stages of destruction: which parts pop off at which stage. Pure functions.
import { STAGE_CORE_VOLUME_FRACTION } from '../data/tuning';

export interface StagePart {
  /** centre and size (local to the object) */
  p: readonly [number, number, number];
  s: readonly [number, number, number];
  /** animation pivots never peel off */
  tag?: string;
  /** hand-tuned stage from the builder (0 = stays for the break) */
  stage?: number;
}

function volume(pt: StagePart): number {
  return Math.abs(pt.s[0] * pt.s[1] * pt.s[2]);
}

function top(pt: StagePart): number {
  return pt.p[1] + pt.s[1] / 2;
}

/**
 * Stage per part: 0 = kept for the final break, k = pops off when stage k is reached.
 * 1. If the builder tagged any part with `stage`, use those tags (clamped to `stages`); untagged parts stay.
 * 2. Otherwise keep the core (the biggest parts holding ≥ STAGE_CORE_VOLUME_FRACTION of the volume) and
 *    animation-tagged parts, rank the rest top-first then smallest-first, and split them evenly across the stages.
 * Deterministic: same parts → same result.
 */
export function assignStages(parts: readonly StagePart[], stages: number): number[] {
  const out = new Array<number>(parts.length).fill(0);
  if (stages <= 0 || parts.length === 0) return out;

  if (parts.some((pt) => pt.stage !== undefined)) {
    parts.forEach((pt, i) => {
      if (pt.stage !== undefined && !pt.tag) out[i] = Math.max(0, Math.min(stages, Math.round(pt.stage)));
    });
    return out;
  }

  const total = parts.reduce((sum, pt) => sum + volume(pt), 0);
  const byVolume = parts.map((_, i) => i).sort((a, b) => volume(parts[b]!) - volume(parts[a]!) || a - b);
  const core = new Set<number>();
  let kept = 0;
  for (const i of byVolume) {
    if (kept >= total * STAGE_CORE_VOLUME_FRACTION && core.size > 0) break;
    core.add(i);
    kept += volume(parts[i]!);
  }

  const peel = parts
    .map((_, i) => i)
    .filter((i) => !core.has(i) && !parts[i]!.tag)
    .sort((a, b) => top(parts[b]!) - top(parts[a]!) || volume(parts[a]!) - volume(parts[b]!) || a - b);
  const n = peel.length;
  peel.forEach((idx, rank) => {
    out[idx] = 1 + Math.floor((rank * stages) / n);
  });
  return out;
}
