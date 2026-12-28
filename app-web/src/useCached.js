import { useEffect, useState } from 'react';
import { fetchCached, getCached, subscribeCache } from './cache.js';

/**
 * useCached(key, fetcher, { staleTime })
 * Returns { data, loading, error } and re-renders when the cache entry
 * for `key` changes — so background revalidation updates the screen
 * without a spinner, and revisits are instant.
 */
export function useCached(key, fetcher, { staleTime = 60000 } = {}) {
  const [data, setData] = useState(() => getCached(key));
  const [loading, setLoading] = useState(() => getCached(key) === undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const cached = getCached(key);
    if (cached !== undefined) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    fetchCached(key, fetcher, { staleTime })
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        // Keep showing cached data if we have any; only surface the
        // error when there's nothing to show.
        if (getCached(key) === undefined) setError(err?.message || 'Could not load data.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, loading, error, setError };
}
