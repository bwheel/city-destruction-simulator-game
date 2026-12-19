// Builder registry: archetype id → Part[].
import { Rng } from '../../core/rng';
import * as actors from './actors';
import * as buildings from './buildings';
import { applyPaint, Kit, type Builder, type BuildOpts, type Built } from './kit';
import * as landmarks from './landmarks';
import * as small from './small';
import * as vehicles from './vehicles';

const REGISTRY: Record<string, Builder> = {
  ...(buildings as unknown as Record<string, Builder>),
  ...(small as unknown as Record<string, Builder>),
  ...(landmarks as unknown as Record<string, Builder>),
  ...(vehicles as unknown as Record<string, Builder>),
  ufo: actors.ufo,
  dino: actors.dino,
  runaway_engine: actors.runaway_engine,
  runaway_car: actors.runaway_car,
  meteor: actors.meteor,
  mixer_bot: actors.mixer_bot,
  helper_bot_robot: actors.helper_bot_robot,
  ...actors.RESCUE_BUILDERS,
};

export function hasBuilder(id: string): boolean {
  return typeof REGISTRY[id] === 'function';
}

/** Build an archetype's parts. `seed` makes variants deterministic. */
export function build(id: string, seed: number, opts: BuildOpts = {}): Built {
  const fn = REGISTRY[id];
  if (typeof fn !== 'function') throw new Error(`No builder for ${id}`);
  const kit = new Kit(new Rng(seed));
  fn(kit, opts);
  const built = kit.done();
  if (opts.paint) applyPaint(built.parts, opts.paint);
  return built;
}
