// §10 SaveStore: StorageAdapter (localStorage | memory), debounce, backup, corrupt fallback.
import { LEVEL_IDS } from '../data/levels';
import { rescueRewardFor } from '../data/rescue';
import { SAVE_DEBOUNCE_MS } from '../data/tuning';
import { deriveUnlocked } from '../logic/progression';
import { migrate } from './migrations';
import { defaultSave, type SaveDataV1 } from './schema';

export const SAVE_KEY = 'toycitykaboom.save';
export const BACKUP_KEY = 'toycitykaboom.save.backup';
export const CORRUPT_KEY = 'toycitykaboom.save.corrupt';

export interface StorageAdapter {
  readonly kind: 'local' | 'memory';
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements StorageAdapter {
  readonly kind = 'memory' as const;
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

/** Wraps a Storage; returns null if it is unavailable or throws (private mode, blocked). */
export function localStorageAdapter(storage: Storage | undefined): StorageAdapter | null {
  try {
    if (!storage) return null;
    const probe = '__tck_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return {
      kind: 'local',
      getItem: (k) => storage.getItem(k),
      setItem: (k, v) => storage.setItem(k, v),
      removeItem: (k) => storage.removeItem(k),
    };
  } catch {
    return null;
  }
}

export interface SaveStoreOptions {
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  voiceAvailable?: boolean;
}

function tryParse(raw: string | null): SaveDataV1 | null {
  if (raw === null) return null;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Apply derived state on load: unlocks from score, rescue vehicles from completions, level unlock chain. */
export function normalize(data: SaveDataV1): SaveDataV1 {
  data.unlocked = deriveUnlocked(data.lifetimeScore, data.unlocked);
  const fleet = new Set(data.rescueFleet);
  LEVEL_IDS.forEach((id, i) => {
    const l = data.levels[id];
    if (l.completed) {
      const reward = rescueRewardFor(id);
      if (reward) fleet.add(reward);
      const next = LEVEL_IDS[i + 1];
      if (next) data.levels[next].unlocked = true;
    }
  });
  data.levels['train-town'].unlocked = true;
  data.rescueFleet = [...fleet];
  if (!data.levels[data.currentLevel].unlocked) data.currentLevel = 'train-town';
  return data;
}

export class SaveStore {
  data: SaveDataV1;
  /** where the loaded data came from */
  loadedFrom: 'main' | 'backup' | 'fresh' = 'fresh';
  private lastWriteAt = -Infinity;
  private timer: unknown = null;
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  writes = 0;

  constructor(
    readonly storage: StorageAdapter,
    private readonly opts: SaveStoreOptions = {},
  ) {
    this.now = opts.now ?? (() => Date.now());
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    this.data = this.load();
  }

  /** Read main → backup → fresh. A broken main save is kept as `.corrupt` for debugging. */
  load(): SaveDataV1 {
    const raw = this.storage.getItem(SAVE_KEY);
    const main = tryParse(raw);
    if (main) {
      this.loadedFrom = 'main';
      return normalize(main);
    }
    if (raw !== null) this.safeSet(CORRUPT_KEY, raw);
    const backup = tryParse(this.storage.getItem(BACKUP_KEY));
    if (backup) {
      this.loadedFrom = 'backup';
      return normalize(backup);
    }
    this.loadedFrom = 'fresh';
    return normalize(defaultSave(new Date(this.now()), this.opts.voiceAvailable ?? false));
  }

  /** Request a save; writes at most once per second (leading + trailing). */
  save(): void {
    const since = this.now() - this.lastWriteAt;
    if (since >= SAVE_DEBOUNCE_MS) {
      this.flush();
      return;
    }
    if (this.timer === null) {
      this.timer = this.setTimer(() => {
        this.timer = null;
        this.flush();
      }, SAVE_DEBOUNCE_MS - since);
    }
  }

  /** Write immediately (used on pagehide / visibilitychange). */
  flush(): void {
    if (this.timer !== null) {
      this.clearTimer(this.timer);
      this.timer = null;
    }
    this.data.updatedAt = new Date(this.now()).toISOString();
    const prev = this.storage.getItem(SAVE_KEY);
    if (prev !== null && tryParse(prev)) this.safeSet(BACKUP_KEY, prev);
    this.safeSet(SAVE_KEY, JSON.stringify(this.data));
    this.lastWriteAt = this.now();
    this.writes += 1;
  }

  /** Parent-gate reset: wipe everything and start fresh. */
  reset(): void {
    for (const k of [SAVE_KEY, BACKUP_KEY, CORRUPT_KEY]) {
      try {
        this.storage.removeItem(k);
      } catch {
        /* ignore */
      }
    }
    const keepSettings = this.data.settings;
    this.data = normalize(defaultSave(new Date(this.now()), this.opts.voiceAvailable ?? false));
    this.data.settings = keepSettings;
    this.flush();
  }

  private safeSet(key: string, value: string): void {
    try {
      this.storage.setItem(key, value);
    } catch {
      /* quota or blocked: the game keeps going with in-memory data */
    }
  }
}
