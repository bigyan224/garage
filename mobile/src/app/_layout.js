import * as WebBrowser from 'expo-web-browser';

// Complete pending OAuth/browser auth sessions (e.g. Google sign-in
// redirect) at app entry — must run outside any screen component.
WebBrowser.maybeCompleteAuthSession();
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../theme';
import UpdatePrompt from '../components/UpdatePrompt';
import SubscriptionLockedScreen from '../components/SubscriptionLockedScreen';
import GraceWarningBanner from '../components/GraceWarningBanner';
import TermsGate from '../components/TermsGate';
import { TERMS_VERSION } from '../config';
import { hasAcceptedTerms, initLocalStore, useLocalState } from '../data/localStore';
import { setAuthTokenGetter, setConnectivityProvider } from '../api/client';
import { useNetInfo } from '@react-native-community/netinfo';
import {
  activateAccount,
  persistLastUserId,
  readLastUserId,
} from '../data/localStore';
import { AppState } from 'react-native';
import { supabase } from '../auth/supabase';
import { useAuthState } from '../auth/useAuthState';
import { noteSignedInUser, pingPresence } from '../auth/devicePresence';
// (readLastUserId used at boot below to restore last account partition)

function AuthTokenBridge() {
  const { session, userId, isLoaded } = useAuthState();
  const net = useNetInfo();
  useEffect(() => {
    setAuthTokenGetter(async () => {
      // getSession returns the cached access token (auto-refreshed by
      // the client while foregrounded); null when signed out.
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token || null;
    });
    return () => setAuthTokenGetter(null);
  }, []);
  // Account partition switching (store-pos pattern): signed-in -> that
  // account's partition; signed-out -> device partition. Passive session
  // expiry is detected (loaded + no user): keep the account partition and
  // never fall back to device data mid-session — that was the cross-
  // account leak. Explicit Sign out is the only path back to device.
  const accountKeyRef = useRef(null);
  const signedOutRef = useRef(false);
  useEffect(() => {
    if (!isLoaded) return;
    if (userId) {
      signedOutRef.current = false;
      accountKeyRef.current = userId;
      activateAccount(userId).catch(() => {});
      return;
    }
    // Loaded + signed out: passive expiry — stay in current partition.
    if (!signedOutRef.current && accountKeyRef.current && accountKeyRef.current !== '__device__') {
      return;
    }
    accountKeyRef.current = '__device__';
    activateAccount('__device__').catch(() => {});
  }, [isLoaded, userId]);
  useEffect(() => {
    setConnectivityProvider(() => net.isConnected !== false);
  }, [net.isConnected]);
  useEffect(() => {
    if (isLoaded && userId) persistLastUserId(userId).catch(() => {});
  }, [isLoaded, userId]);
  // Device presence heartbeat for the admin panel: ping on sign-in /
  // foreground, then every 30s while foregrounded. Silent on failure.
  useEffect(() => {
    if (!isLoaded || !userId) {
      noteSignedInUser(null);
      return undefined;
    }
    noteSignedInUser(userId);
    let stopped = false;
    const ping = () => {
      if (!stopped) pingPresence().catch(() => {});
    };
    ping();
    const interval = setInterval(ping, 30000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') ping();
    });
    return () => {
      stopped = true;
      clearInterval(interval);
      sub.remove();
    };
  }, [isLoaded, userId]);
  useEffect(() => {
    void session;
  }, [session]);
  return null;
}

// OAuth / email-confirm deep links (garagekhata://auth/callback?code=…)
// can arrive while the app is running — exchange the PKCE code for a
// session here so confirmations and Google returns complete anywhere.
function useOAuthDeepLinks() {
  useEffect(() => {
    let mounted = true;
    async function handleUrl(url) {
      if (!mounted || !url) return;
      try {
        const params = Linking.parse(url);
        const codeParam = params.queryParams?.code;
        if (codeParam) {
          await supabase.auth.exchangeCodeForSession(codeParam);
        }
      } catch {}
    }
    Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => handleUrl(e.url));
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
}

// Subscription gate: a garage whose trial/plan ended (or that the
// admin suspended) sees only the lock screen — no tabs, no data —
// until the admin extends it and the user taps "check again". The
// device (signed-out) partition has no subscription and never locks.
function AppGate() {
  const state = useLocalState();
  const [graceDismissed, setGraceDismissed] = useState(false);
  const locked = Boolean(state.subscription?.locked && !state.subscription?.isAdmin);
  const onGrace = Boolean(state.subscription?.onGrace && !state.subscription?.isAdmin);
  // Legal gate runs before the subscription lock: a garage that never
  // accepted the terms sees the checkbox first (server record wins,
  // offline cache covers offline boots; device partition never gates).
  const termsOk = hasAcceptedTerms(TERMS_VERSION);
  if (!termsOk) {
    return (
      <>
        <StatusBar style="dark" />
        <UpdatePrompt />
        <TermsGate />
      </>
    );
  }
  if (locked) {
    return (
      <>
        <StatusBar style="dark" />
        <UpdatePrompt />
        <SubscriptionLockedScreen />
      </>
    );
  }
  return (
    <>
      <StatusBar style="dark" />
      <UpdatePrompt />
      {onGrace && !graceDismissed && (
        <GraceWarningBanner subscription={state.subscription} onDismiss={() => setGraceDismissed(true)} />
      )}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="vehicles/[id]/index" />
        <Stack.Screen name="vehicles/[id]/add-service" />
        <Stack.Screen name="vehicles/[id]/edit-service" />
        <Stack.Screen name="vehicles/[id]/edit-vehicle" />
        <Stack.Screen name="quick-sale" />
        <Stack.Screen name="add-expense" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="[...rest]" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  // OTA: UpdatePrompt checks/downloads in the background during use and
  // offers a one-tap restart when ready. Nothing auto-restarts the app
  // mid-work. (No-ops in Expo Go / development.)
  useOAuthDeepLinks();

  useEffect(() => {
    (async () => {
      await initLocalStore().catch(() => {});
      // Cold boot into the last signed-in account's partition so the
      // app opens on that account's data even before auth resolves
      // (store-pos local-scope pattern). If auth later reports a
      // different signed-in user, the bridge swaps partitions.
      try {
        const lastId = await readLastUserId();
        if (lastId) await activateAccount(lastId);
      } catch {}
    })();
  }, []);
  return (
    <>
      <AuthTokenBridge />
      <AppGate />
    </>
  );
}
