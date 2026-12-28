import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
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
    }).catch(() => mounted && setIsLoaded(true));
    const { data: listener } = supabase.auth.onAuthStateChange((_e, next) => {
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

  const value = {
    isLoaded,
    session,
    user,
    userId: user?.id || null,
    email: user?.email || user?.user_metadata?.email || '',
    name: user?.user_metadata?.full_name || user?.user_metadata?.name || '',
    isSignedIn: Boolean(user?.id),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
