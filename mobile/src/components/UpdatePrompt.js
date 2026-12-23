import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import AppButton from './AppButton';
import { theme } from '../theme';

// Two-step OTA flow:
//  1. Background check (launch/foreground): if an update exists, show a
//     "Download update" prompt. Nothing downloads automatically.
//  2. User taps Download -> fetchUpdateAsync() downloads it.
//  3. When downloaded, show a "Restart to update" prompt.
// The app NEVER reloads itself; only the user's tap applies an update.
// No-ops in Expo Go / development (Updates unavailable there).
export default function UpdatePrompt() {
  const updates = Updates.useUpdates();
  const [available, setAvailable] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const checkingRef = useRef(false);

  const checkInBackground = useCallback(async () => {
    if (!Updates.isEnabled || busyRef.current || checkingRef.current) return;
    checkingRef.current = true;
    try {
      const result = await Updates.checkForUpdateAsync();
      if (result.isAvailable) setAvailable(true);
    } catch {
      // Offline / no server reachable: stay silent, retry next launch.
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cancelled) return;
      await checkInBackground();
    })();
    return () => {
      cancelled = true;
    };
  }, [checkInBackground]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkInBackground();
    });
    return () => sub.remove();
  }, [checkInBackground]);

  async function handleDownload() {
    if (busyRef.current || downloading) return;
    busyRef.current = true;
    setError('');
    setDownloading(true);
    try {
      await Updates.fetchUpdateAsync();
      // useUpdates() flips isUpdatePending once downloaded; the restart
      // prompt below appears automatically. Do NOT reload here.
    } catch {
      setError('Download failed. Check your connection and try again.');
    } finally {
      setDownloading(false);
      busyRef.current = false;
    }
  }

  async function handleRestart() {
    if (busyRef.current) return;
    busyRef.current = true;
    setRestarting(true);
    setError('');
    try {
      await Updates.reloadAsync();
    } catch {
      setRestarting(false);
      busyRef.current = false;
      setError('Could not restart. Close and reopen the app to apply the update.');
    }
  }

  if (!Updates.isEnabled) return null;

  // Stage 2: downloaded and pending -> restart prompt.
  if (updates.isUpdatePending) {
    return (
      <View style={styles.wrap} pointerEvents="box-none">
        <View style={styles.card}>
          <Text style={styles.title}>Update downloaded</Text>
          <Text style={styles.sub}>
            The new version is ready. Restart Garage to apply it — your offline data stays
            safe.
          </Text>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <AppButton title="Restart to update" onPress={handleRestart} loading={restarting} />
          {restarting && (
            <View style={styles.row}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text style={styles.rowText}>Restarting…</Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  // Stage 1: an update is available, not yet downloaded -> download prompt.
  if (available) {
    return (
      <View style={styles.wrap} pointerEvents="box-none">
        <View style={styles.card}>
          <Text style={styles.title}>Update available</Text>
          <Text style={styles.sub}>
            A new version of Garage is available. Download it now — Garage keeps working
            while it downloads.
          </Text>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <AppButton
            title={downloading ? 'Downloading…' : 'Download update'}
            onPress={handleDownload}
            loading={downloading}
          />
          <Text style={styles.hint}>You can keep using Garage. Nothing installs until you restart.</Text>
        </View>
      </View>
    );
  }

  return null;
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
  sub: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    marginTop: 4,
    marginBottom: theme.spacing.md,
    lineHeight: 22,
  },
  hint: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: theme.spacing.sm },
  error: { color: theme.colors.error, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.sm, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  rowText: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '600' },
});
