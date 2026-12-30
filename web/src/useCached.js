import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCached, getCached, subscribeCache } from './cache.js';

const DEFAULT_STALE_TIME = 30000;

/**
 * useCached(key, fetcher, { staleTime })
 * Returns { data, loading, error, refresh }.
 * - First load: fetches (shared in-flight on repeats).
 * - Revisit within staleTime: instant from cache, no request.
 * - Revisit past staleTime (incl. tab switches back via `active`):
 *   shows cache instantly and revalidates in the background.
 * - refresh(true) after a mutation: forces a fresh fetch.
 * Pages kept mounted (display:none) call refresh() when they become
 * active again; the TTL check inside decides whether to hit the server.
 */
export function useCached(key, fetcher, { staleTime = DEFAULT_STALE_TIME } = {}) {
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [data, setData] = useState(() => getCached(key));
  const [loading, setLoading] = useState(() => getCached(key) === undefined);
  const [error, setError] = useState('');

  const refresh = useCallback(
    async (force = false) => {
      try {
        const result = await fetchCached(key, (...args) => fetcherRef.current(...args), {
          staleTime,
          force,
        });
        setData(result);
        setError('');
        setLoading(false);
        return result;
      } catch (err) {
        // Keep showing cached data if we have any; only surface the
        // error when there is nothing to show (or it was forced).
        if (getCached(key) === undefined || force) {
          setError(err?.message || 'Could not load data.');
        }
        setLoading(false);
        throw err;
      }
    },
    [key, staleTime]
  );

  useEffect(() => {
    let cancelled = false;
    const cached = getCached(key);
    if (cached !== undefined) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    fetchCached(key, (...args) => fetcherRef.current(...args), { staleTime })
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        if (getCached(key) === undefined) {
          setError(err?.message || 'Could not load data.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const unsub = subscribeCache((changed) => {
      if (cancelled) return;
      if (changed === key || changed === '*') {
        const next = getCached(key);
        if (next !== undefined) {
          setData(next);
          setError('');
        }
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [key, staleTime]);

  return { data, loading, error, refresh, setError };
}
