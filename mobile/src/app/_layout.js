import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../theme';
import { initLocalStore } from '../data/localStore';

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
      </Stack>
    </>
  );
}
