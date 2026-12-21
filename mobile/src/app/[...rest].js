import { useEffect } from 'react';
import { router, useGlobalSearchParams } from 'expo-router';
import { LoadingState } from '../components/StateViews';

// Catch-all for deep links that don't match a tab/detail route — most
// importantly OAuth redirects (garage://oauth-native-callback?...)
// returning from the browser. Never strand the user on a blank screen:
// wait briefly for Clerk to finish the flow, then go home.
export default function CatchAllScreen() {
  const params = useGlobalSearchParams();

  useEffect(() => {
    const hasOAuthParams =
      params &&
      (params.__clerk_handshake ||
        params.clerk_handshake ||
        params.code ||
        params.error);

    const t = setTimeout(() => {
      router.replace('/');
    }, hasOAuthParams ? 2500 : 600);
    return () => clearTimeout(t);
  }, [params]);

  return <LoadingState message="Returning to Garage…" />;
}
