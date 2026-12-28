// In-memory query cache (app-like): data survives tab switches and
// revisits render instantly from cache while revalidating in the
// background. Keyed by string; mutations invalidate by prefix.
const store = new Map(); // key -> { data, promise, updatedAt }
const listeners = new Set();

function notify(key) {
  listeners.forEach((fn) => {
    try { fn(key); } catch {}
  });
}

export function subscribeCache(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getCached(key) {
  return store.get(key)?.data;
}

export function setCached(key, data) {
  const prev = store.get(key);
  store.set(key, { ...(prev || {}), data, updatedAt: Date.now(), promise: undefined });
  notify(key);
}

export function invalidateCache(prefix) {
  let changed = false;
  for (const key of [...store.keys()]) {
    if (!prefix || key.startsWith(prefix)) {
      store.delete(key);
      changed = true;
      notify(key);
    }
  }
  return changed;
}

/**
 * fetchCached(key, fetcher, { staleTime }) -> { data, loading, error }
 * - First call: fetches, shares the in-flight promise on repeats.
 * - Later calls within staleTime: returns cache, no fetch.
 * - Later calls past staleTime: returns cache AND revalidates quietly.
 */
export async function fetchCached(key, fetcher, { staleTime = 60000 } = {}) {
  const entry = store.get(key);
  if (entry?.data !== undefined) {
    const fresh = Date.now() - (entry.updatedAt || 0) < staleTime;
    if (!fresh && !entry.promise) {
      entry.promise = Promise.resolve()
        .then(fetcher)
        .then((data) => {
          store.set(key, { data, updatedAt: Date.now(), promise: undefined });
          notify(key);
          return data;
        })
        .catch(() => entry.data)
        .finally(() => {
          const cur = store.get(key);
          if (cur) cur.promise = undefined;
        });
    }
    return entry.data;
  }
  if (entry?.promise) return entry.promise;
  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      store.set(key, { data, updatedAt: Date.now(), promise: undefined });
      notify(key);
      return data;
    })
    .catch((err) => {
      store.delete(key);
      throw err;
    });
  store.set(key, { ...(entry || {}), promise });
  return promise;
}

// Clear everything (sign-out / account switch).
export function clearCache() {
  store.clear();
  listeners.forEach((fn) => { try { fn('*'); } catch {} });
}
