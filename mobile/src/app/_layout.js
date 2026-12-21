import { ClerkProvider, useAuth } from "@clerk/expo";
import * as WebBrowser from 'expo-web-browser';

// Complete pending OAuth/browser auth sessions (e.g. Google sign-in
// redirect) at app entry — must run outside any screen component.
WebBrowser.maybeCompleteAuthSession();
import { tokenCache } from "@clerk/expo/token-cache";
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../theme';
import { initLocalStore } from '../data/localStore';
import { setAuthTokenGetter, setConnectivityProvider } from '../api/client';
import { useNetInfo } from '@react-native-community/netinfo';
import { persistLastClerkId } from '../data/localStore';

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
    initLocalStore().catch(() => {});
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
