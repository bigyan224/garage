// In-memory query cache for the admin panel: revisiting a tab renders
// instantly from cache instead of refetching (and waiting on Render),
// while a short stale window + mutation invalidation keep data fresh:
// - within staleTime: served from cache, no request at all;
// - past staleTime: served from cache AND revalidated quietly in the
//   background (screen updates itself, no spinner), so external changes
//   appear within staleTime + one request;
// - after any admin mutation (plan/payment/info): entries are
//   invalidated and force-refetched, so you never see your own change
//   as stale data.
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
  for (const key of [...store.keys()]) {
    if (!prefix || key.startsWith(prefix)) {
      store.delete(key);
      notify(key);
    }
  }
}

export async function fetchCached(key, fetcher, { staleTime = 30000, force = false } = {}) {
  const entry = store.get(key);
  if (entry?.promise) return entry.promise;

  if (entry?.data !== undefined && !force) {
    const fresh = Date.now() - (entry.updatedAt || 0) < staleTime;
    if (!fresh) {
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

  // No cached data, or force (post-mutation): fetch and await the fresh
  // value. Previous data (if any) stays on screen until it lands and is
  // restored if the fetch fails.
  const previous =
    entry?.data !== undefined ? { data: entry.data, updatedAt: entry.updatedAt } : null;
  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      store.set(key, { data, updatedAt: Date.now(), promise: undefined });
      notify(key);
      return data;
    })
    .catch((err) => {
      if (previous) store.set(key, { ...previous, promise: undefined });
      else store.delete(key);
      throw err;
    });
  store.set(key, { ...(previous || {}), promise });
  return promise;
}

// Clear everything (sign-out / session loss).
export function clearCache() {
  store.clear();
  listeners.forEach((fn) => { try { fn('*'); } catch {} });
}
