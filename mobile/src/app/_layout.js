import { ClerkProvider, useAuth } from "@clerk/expo";
import * as WebBrowser from 'expo-web-browser';

// Complete pending OAuth/browser auth sessions (e.g. Google sign-in
// redirect) at app entry — must run outside any screen component.
WebBrowser.maybeCompleteAuthSession();
import { tokenCache } from "@clerk/expo/token-cache";
import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../theme';
import UpdatePrompt from '../components/UpdatePrompt';
import SubscriptionLockedScreen from '../components/SubscriptionLockedScreen';
import GraceWarningBanner from '../components/GraceWarningBanner';
import { initLocalStore, useLocalState } from '../data/localStore';
import { setAuthTokenGetter, setConnectivityProvider } from '../api/client';
import { useNetInfo } from '@react-native-community/netinfo';
import { activateAccount, persistLastClerkId, readLastClerkId } from '../data/localStore';
// (readLastClerkId used at boot below to restore last account partition)

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

if (!publishableKey) {
  throw new Error("Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Add your key to .env.local.\nRun: 1) clerk auth login  2) clerk link  3) clerk env pull — then restart the dev server.");
}

function AuthTokenBridge() {
  const { getToken, userId, isLoaded } = useAuth();
  const net = useNetInfo();
  useEffect(() => {
    setAuthTokenGetter(() => getToken());
    return () => setAuthTokenGetter(null);
  }, [getToken]);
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
    if (isLoaded && userId) persistLastClerkId(userId).catch(() => {});
  }, [isLoaded, userId]);
  return null;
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
      </Stack>
    </>
  );
}

export default function RootLayout() {
  // OTA: UpdatePrompt checks/downloads in the background during use and
  // offers a one-tap restart when ready. Nothing auto-restarts the app
  // mid-work. (No-ops in Expo Go / development.)

  useEffect(() => {
    (async () => {
      await initLocalStore().catch(() => {});
      // Cold boot into the last signed-in account's partition so the
      // app opens on that account's data even before Clerk resolves
      // (store-pos local-scope pattern). If Clerk later reports a
      // different signed-in user, AuthTokenBridge swaps partitions.
      try {
        const lastId = await readLastClerkId();
        if (lastId) await activateAccount(lastId);
      } catch {}
    })();
  }, []);
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <AuthTokenBridge />
      <AppGate />
    </ClerkProvider>
  );
}
