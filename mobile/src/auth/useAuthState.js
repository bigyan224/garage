import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// React state mirroring the Supabase session — the small surface the
// app needs (isLoaded / userId), replacing Clerk's useAuth hooks.
export function useAuthState() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session || null);
      setUser(data.session?.user || null);
      setIsLoaded(true);
    }).catch(() => {
      if (mounted) setIsLoaded(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!mounted) return;
      setSession(next || null);
      setUser(next?.user || null);
      setIsLoaded(true);
    });
    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const userId = user?.id || null;
  const email = user?.email || user?.user_metadata?.email || '';
  const name =
    user?.user_metadata?.full_name || user?.user_metadata?.name || email.split('@')[0] || '';

  return { isLoaded, session, user, userId, email, name, isSignedIn: Boolean(userId) };
}
