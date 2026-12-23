import { ClerkProvider, useAuth } from "@clerk/expo";
import * as WebBrowser from 'expo-web-browser';

// Complete pending OAuth/browser auth sessions (e.g. Google sign-in
// redirect) at app entry — must run outside any screen component.
WebBrowser.maybeCompleteAuthSession();
import { tokenCache } from "@clerk/expo/token-cache";
import { useEffect, useRef } from 'react';
import { Stack } from 'expo-router';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../theme';
import { initLocalStore } from '../data/localStore';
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

export default function RootLayout() {
  const updates = Updates.useUpdates();

  // OTA: an update downloaded on launch applies immediately instead of
  // waiting for the next cold start. (No-ops in Expo Go / development.)
  useEffect(() => {
    if (updates.isUpdatePending && Updates.isEnabled) {
      Updates.reloadAsync().catch(() => {});
    }
  }, [updates.isUpdatePending]);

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
      <>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="vehicles/[id]/index" />
          <Stack.Screen name="vehicles/[id]/add-service" />
          <Stack.Screen name="vehicles/[id]/edit-service" />
          <Stack.Screen name="quick-sale" />
          <Stack.Screen name="add-expense" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="sign-in" />
        </Stack>
      </>
    </ClerkProvider>
  );
}
