import { useEffect } from 'react';
import { router, useGlobalSearchParams } from 'expo-router';
import { LoadingState } from '../components/StateViews';
import { useAuthState } from '../auth/useAuthState';

// Catch-all for deep links that don't match a tab/detail route — most
// importantly OAuth/email returns (garagekhata://auth/callback?code=…)
// coming back from the browser. The root layout's deep-link handler
// exchanges the code for a session; here we just wait for auth to
// resolve, then go home (or to sign-in if it didn't complete).
export default function CatchAllScreen() {
  const params = useGlobalSearchParams();
  const { isLoaded, isSignedIn } = useAuthState();

  useEffect(() => {
    const hasAuthParams =
      params && (params.code || params.error || params.access_token || params.refresh_token);

    // Auth return: wait until Supabase has resolved the session before
    // navigating Home — a fixed timer here previously raced session
    // activation and could drop the user back on the sign-in screen.
    if (hasAuthParams) {
      if (!isLoaded) return undefined;
      const t = setTimeout(() => {
        router.replace(isSignedIn ? '/' : '/sign-in');
      }, 350);
      return () => clearTimeout(t);
    }

    const t = setTimeout(() => {
      router.replace('/');
    }, 600);
    return () => clearTimeout(t);
  }, [params, isLoaded, isSignedIn]);

  return <LoadingState message="Returning to GarageKhata…" />;
}
