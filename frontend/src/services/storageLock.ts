// Serialize read-modify-write operations per storage key. Web Locks also
// covers another tab. The in-process chain is the fallback on older browsers.
const writes = new Map<string, Promise<unknown>>();
export function withStorageLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = writes.get(key) ?? Promise.resolve();
  const run = previous.then(async () => {
    let entered = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.locks) {
        return await navigator.locks.request(key, () => {
          entered = true;
          return task();
        });
      }
    } catch (error) {
      // A denied lock can fall back to the per-tab queue. Never retry a task
      // that already entered the critical section, e.g. after an HTTP error.
      if (entered) throw error;
    }
    return task();
  });
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  writes.set(key, tail);
  void tail.then(() => {
    if (writes.get(key) === tail) writes.delete(key);
  });
  return run;
}
