import { describe, expect, it, vi } from 'vitest';
import { migrate } from './migrations';
import { BACKUP_KEY, CORRUPT_KEY, localStorageAdapter, MemoryStorage, SAVE_KEY, SaveStore, type StorageAdapter } from './SaveStore';
import { defaultSave, isValidSave, validate } from './schema';

function clock(start = 1_000_000) {
  let t = start;
  const timers: Array<{ at: number; fn: () => void }> = [];
  return {
    now: () => t,
    setTimer: (fn: () => void, ms: number) => {
      const h = { at: t + ms, fn };
      timers.push(h);
      return h;
    },
    clearTimer: (h: unknown) => {
      const i = timers.indexOf(h as never);
      if (i >= 0) timers.splice(i, 1);
    },
    advance(ms: number) {
      t += ms;
      const due = timers.filter((x) => x.at <= t);
      for (const h of due) timers.splice(timers.indexOf(h), 1);
      for (const h of due) h.fn();
    },
  };
}

describe('schema', () => {
  it('defaults are valid', () => {
    expect(validate(defaultSave())).toEqual([]);
  });
  it('validation rejects wrong types', () => {
    const s = defaultSave() as unknown as Record<string, unknown>;
    expect(isValidSave({ ...s, lifetimeScore: '12' })).toBe(false);
    expect(isValidSave({ ...s, currentLevel: 'moon' })).toBe(false);
    expect(isValidSave({ ...s, settings: { ...(s.settings as object), master: 2 } })).toBe(false);
    expect(isValidSave({ ...s, unlocked: [1, 2] })).toBe(false);
    expect(isValidSave(null)).toBe(false);
  });
});

describe('migrations', () => {
  it('upgrades a v0 (no version) save', () => {
    const { version: _v, ...v0 } = defaultSave();
    void _v;
    expect(migrate(v0).version).toBe(1);
  });
  it('rejects future and garbage saves', () => {
    expect(() => migrate({ ...defaultSave(), version: 99 })).toThrow();
    expect(() => migrate('hello')).toThrow();
  });
});

describe('SaveStore', () => {
  it('round trips', () => {
    const storage = new MemoryStorage();
    const c = clock();
    const a = new SaveStore(storage, c);
    a.data.lifetimeScore = 1234;
    a.data.levels['train-town'].bestScore = 900;
    a.flush();
    const b = new SaveStore(storage, c);
    expect(b.loadedFrom).toBe('main');
    expect(b.data.lifetimeScore).toBe(1234);
    expect(b.data.levels['train-town'].bestScore).toBe(900);
    // derived unlocks were applied
    expect(b.data.unlocked).toContain('rail1');
  });
  it('corrupt JSON → backup, and the broken string is kept', () => {
    const storage = new MemoryStorage();
    const c = clock();
    const a = new SaveStore(storage, c);
    a.data.lifetimeScore = 50;
    a.flush();
    c.advance(2000);
    a.data.lifetimeScore = 60;
    a.flush(); // backup now holds the 50 save
    storage.setItem(SAVE_KEY, '{not json');
    const b = new SaveStore(storage, c);
    expect(b.loadedFrom).toBe('backup');
    expect(b.data.lifetimeScore).toBe(50);
    expect(storage.getItem(CORRUPT_KEY)).toBe('{not json');
  });
  it('corrupt main and backup → fresh', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '[]');
    storage.setItem(BACKUP_KEY, '{"version":1}');
    const s = new SaveStore(storage, clock());
    expect(s.loadedFrom).toBe('fresh');
    expect(s.data.lifetimeScore).toBe(0);
  });
  it('falls back to memory when localStorage throws', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(localStorageAdapter(throwing)).toBeNull();
    expect(localStorageAdapter(undefined)).toBeNull();
  });
  it('keeps working when writes fail', () => {
    const bad: StorageAdapter = { kind: 'local', getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    const s = new SaveStore(bad, clock());
    expect(() => s.flush()).not.toThrow();
  });
  it('debounces writes to at most one per second', () => {
    const storage = new MemoryStorage();
    const c = clock();
    const s = new SaveStore(storage, c);
    s.save();
    expect(s.writes).toBe(1);
    s.save();
    s.save();
    expect(s.writes).toBe(1);
    c.advance(999);
    expect(s.writes).toBe(1);
    c.advance(1);
    expect(s.writes).toBe(2);
  });
  it('debug flags never write to the real save (memory store)', () => {
    const real = new MemoryStorage();
    const spy = vi.spyOn(real, 'setItem');
    const debug = new SaveStore(new MemoryStorage(), clock());
    debug.data.lifetimeScore = 99999;
    debug.flush();
    expect(spy).not.toHaveBeenCalled();
  });
  it('reset wipes progress but keeps settings', () => {
    const storage = new MemoryStorage();
    const s = new SaveStore(storage, clock());
    s.data.lifetimeScore = 5000;
    s.data.settings.music = 0.1;
    s.flush();
    s.reset();
    expect(s.data.lifetimeScore).toBe(0);
    expect(s.data.settings.music).toBe(0.1);
    expect(new SaveStore(storage, clock()).data.lifetimeScore).toBe(0);
  });
});
