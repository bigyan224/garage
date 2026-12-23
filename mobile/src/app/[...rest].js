import { useEffect } from 'react';
import { useAuth } from '@clerk/expo';
import { router, useGlobalSearchParams } from 'expo-router';
import { LoadingState } from '../components/StateViews';

// Catch-all for deep links that don't match a tab/detail route — most
// importantly OAuth redirects (garage://oauth-native-callback?...)
// returning from the browser. Never strand the user on a blank screen:
// wait briefly for Clerk to finish the flow, then go home.
export default function CatchAllScreen() {
  const params = useGlobalSearchParams();
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    const hasOAuthParams =
      params &&
      (params.__clerk_handshake ||
        params.clerk_handshake ||
        params.code ||
        params.error);

    // OAuth return: wait until Clerk has actually resolved auth before
    // navigating Home. Previously a fixed 2.5s timer raced setActive()
    // and could drop the user back on the sign-in screen.
    if (hasOAuthParams) {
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

  return <LoadingState message="Returning to Garage…" />;
}
