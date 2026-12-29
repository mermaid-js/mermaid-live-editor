/**
 * Runes-based localStorage persistence, shared by the persisted state in
 * `state.svelte.ts`, `migrations.svelte.ts`, `promo.svelte.ts` and History.
 *
 * Values are stored as plain JSON. Reads of missing or corrupt values fall
 * back to the provided default, so values written by older versions of the
 * editor (which serialized plain objects to the same JSON shape) stay loadable.
 */

const hasStorage = (): boolean => typeof window !== 'undefined' && !!window.localStorage;

export const readJSON = <T>(key: string, fallback: T): T => {
  if (!hasStorage()) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      return fallback;
    }
    // A stored literal "null" means the value is absent: the pre-runes
    // persistence layer never wrote null and treated it as missing.
    return (JSON.parse(raw) as T) ?? fallback;
  } catch {
    return fallback;
  }
};

export const writeJSON = (key: string, value: unknown): void => {
  if (hasStorage()) {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
};

export interface Persisted<T> {
  value: T;
  // Re-reads storage. Call it before changing a value that other tabs also
  // write, or the next set overwrites their changes with this tab's old copy.
  refresh: () => void;
}

// A localStorage-backed reactive value. Reads on init, writes on every set.
// Raw state: replace `value` wholesale to change it. With a deep proxy,
// in-place mutation would update the UI without ever being persisted.
export const persisted = <T>(key: string, initial: T): Persisted<T> => {
  let value = $state.raw<T>(readJSON(key, initial));
  // True after a failed write (storage full): only this tab has the value then.
  let unsaved = false;
  return {
    refresh() {
      if (unsaved) {
        return;
      }
      const stored = readJSON(key, value);
      // Same content: keep the old object, so nothing renders again.
      if (JSON.stringify(stored) !== JSON.stringify(value)) {
        value = stored;
      }
    },
    get value() {
      return value;
    },
    set value(next: T) {
      value = next;
      unsaved = true;
      writeJSON(key, next);
      unsaved = false;
    }
  };
};
