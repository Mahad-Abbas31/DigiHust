// PERF-003: debounced localStorage cache writes.
// Values are kept as-is and serialized once per burst of changes (not on every state change);
// call flush() when the page is hidden or closed so the last change is not lost.

type StorageLike = Pick<Storage, 'setItem'>;

export interface DebouncedStorageWriter {
  schedule: (key: string, value: unknown) => void;
  flush: () => void;
  cancel: () => void;
}

export function createDebouncedStorageWriter(
  delayMs = 500,
  getStorage: () => StorageLike | undefined = () =>
    (typeof localStorage !== 'undefined' ? localStorage : undefined)
): DebouncedStorageWriter {
  const pending = new Map<string, unknown>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (pending.size === 0) return;
    const storage = getStorage();
    const entries = Array.from(pending.entries());
    pending.clear();
    if (!storage) return;
    for (const [key, value] of entries) {
      try {
        storage.setItem(key, JSON.stringify(value));
      } catch (err) {
        // Quota exceeded or storage disabled: the cache is optional, keep going.
        console.warn(`LocalStorage write error for ${key}:`, err);
      }
    }
  };

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    pending.clear();
  };

  const schedule = (key: string, value: unknown) => {
    pending.set(key, value);
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(flush, delayMs);
  };

  return { schedule, flush, cancel };
}
