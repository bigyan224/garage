import { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import AppButton from './AppButton';
import { theme } from '../theme';

// Non-blocking OTA flow (Clash-Royale style):
//  - checks for updates in the background on launch and foreground
//  - downloads silently; the app stays fully usable throughout
//  - shows a prompt only when an update is downloaded and ready
//  - "Restart to update" button applies it immediately
// No-ops in Expo Go / development (Updates unavailable there).
export default function UpdatePrompt() {
  const updates = Updates.useUpdates();
  const checkedRef = useRef(false);

  async function checkInBackground() {
    if (checkedRef.current) return;
    checkedRef.current = true;
    try {
      if (!Updates.isEnabled) return;
      const result = await Updates.checkForUpdateAsync();
      if (result.isAvailable) {
        await Updates.fetchUpdateAsync();
      }
    } catch {
      // Offline / no update server reachable: stay silent, retry next launch.
    }
  }

  useEffect(() => {
    checkInBackground();
    checkedRef.current = false;
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkedRef.current = false;
        checkInBackground();
      }
    });
    return () => sub.remove();
  }, []);

  if (!Updates.isEnabled || !updates.isUpdatePending) return null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.card}>
        <Text style={styles.title}>Update ready</Text>
        <Text style={styles.sub}>
          A new version of Garage has downloaded. Restart to apply it — your offline data
          stays safe.
        </Text>
        <AppButton
          title="Restart to update"
          onPress={() => Updates.reloadAsync().catch(() => {})}
          loading={updates.isRestarting}
        />
        {updates.isRestarting && (
          <View style={styles.row}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.rowText}>Restarting…</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
    zIndex: 50,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    ...theme.shadow,
  },
  title: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  sub: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, marginTop: 4, marginBottom: theme.spacing.md, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  rowText: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '600' },
});
