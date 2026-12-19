// Typed event bus. Gameplay emits; audio, UI and save only listen.
import type { Family } from '../data/materials';
import type { DamageOutcome } from '../logic/damage';

export interface V3Like {
  x: number;
  y: number;
  z: number;
}

export interface GameEvents {
  objectHit: { id: number; outcome: DamageOutcome; at: V3Like; material: string; family?: Family; byCatastrophe: boolean };
  objectBroken: { id: number; at: V3Like; material: string; size: string; points: number; meter: number; chain: number; family?: Family; byCatastrophe: boolean; archetype: string };
  /** an object reached a new damage stage (§5.3); a big hit can skip stages, `stage` is the one reached */
  objectStage: { id: number; at: V3Like; stage: number; stages: number; material: string };
  mismatch: { id: number; at: V3Like; correct: Family; repeat: number };
  locked: { id: number; at: V3Like };
  protectedHit: { at: V3Like };
  weaponFired: { family: Family; tier: number };
  weaponSelected: { family: Family };
  rocketBoom: { at: V3Like; tier: number };
  comboChanged: { chain: number; multiplier: number };
  scoreChanged: { score: number; lifetime: number };
  meterFull: Record<string, never>;
  unlock: { id: string };
  catastropheStarted: { id: string; at: V3Like };
  catastropheEnded: { id: string };
  catastropheReady: { id: string };
  stomp: { at: V3Like; big: boolean };
  trainHorn: { at: V3Like };
  crossingBell: { on: boolean };
  levelStarted: { levelId: string };
  levelComplete: { levelId: string };
  rescueStarted: Record<string, never>;
  rebuildBloop: { step: number };
  uiClick: Record<string, never>;
  shake: { strength: number };
  /** a named synth sound (catastrophes, rescue); audio maps names to recipes */
  sound: { name: string; arg?: number };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

  on<K extends keyof GameEvents>(type: K, fn: Handler<GameEvents[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(fn as Handler<never>);
    return () => set.delete(fn as Handler<never>);
  }

  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    for (const fn of set) {
      try {
        (fn as Handler<GameEvents[K]>)(payload);
      } catch (err) {
        console.error(`event handler for ${String(type)} failed`, err);
      }
    }
  }
}
