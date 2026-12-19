// §10 migration chain: vN → vN+1. Every future field needs a default and a migration test.
import { isValidSave, type SaveDataV1 } from './schema';

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * MIGRATIONS[n] upgrades a version-n save to version n+1.
 * Version 0 is the pre-release shape (no `version` field): it only needs the field added.
 */
export const MIGRATIONS: Record<number, Migration> = {
  0: (raw) => ({ ...raw, version: 1 }),
};

export const CURRENT_VERSION = 1;

/** Upgrade any known older save to the current version. Throws if the result is not a valid save. */
export function migrate(raw: unknown): SaveDataV1 {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('save is not an object');
  let data = raw as Record<string, unknown>;
  let version = typeof data.version === 'number' ? data.version : 0;
  if (version > CURRENT_VERSION) throw new Error(`save is from a newer game (v${version})`);
  while (version < CURRENT_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error(`no migration from v${version}`);
    data = step(data);
    version += 1;
  }
  if (!isValidSave(data)) throw new Error('save failed validation');
  return data;
}
