import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useNetInfo } from '@react-native-community/netinfo';
import { API_BASE_URL, getHealth } from '../api/client';
import { resetQuarantinedOps, syncNow, useLocalState } from '../data/localStore';
import AppButton from '../components/AppButton';
import DetailHeader from '../components/DetailHeader';
import { theme } from '../theme';

function InfoRow({ icon, label, value }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={20} color={theme.colors.primary} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function SettingsScreen() {
  const localState = useLocalState();
  const net = useNetInfo();
  const [syncing, setSyncing] = useState(false);
  const quarantinedOps = localState.pendingOps.filter((o) => o.quarantined);
  const waitingCount = localState.pendingOps.length - quarantinedOps.length;
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    setChecking(true);
    setError('');
    try {
      setHealth(await getHealth());
    } catch (e) {
      setHealth(null);
      setError(e.message);
    } finally {
      setChecking(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void check();
    }, [check])
  );

  async function onSyncNow() {
    setSyncing(true);
    try {
      await syncNow();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <View style={styles.wrapper}>
      <DetailHeader title="Settings" />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.section}>Sync</Text>
      <View style={styles.card}>
        <InfoRow
          icon="cloud-done-outline"
          label="Connection"
          value={net.isConnected === false ? 'Offline' : 'Online'}
        />
        <InfoRow
          icon="time-outline"
          label="Waiting to sync"
          value={`${waitingCount} ${waitingCount === 1 ? 'change' : 'changes'}`}
        />
        {quarantinedOps.length > 0 && (
          <InfoRow
            icon="alert-circle-outline"
            label="Skipped changes"
            value={`${quarantinedOps.length} ${quarantinedOps.length === 1 ? 'change' : 'changes'}`}
          />
        )}
        <InfoRow
          icon="refresh-outline"
          label="Last synced"
          value={
            localState.lastSyncedAt
              ? new Date(localState.lastSyncedAt).toLocaleString('en-GB')
              : 'Not yet'
          }
        />
        {!!localState.lastSyncError && (
          <Text style={styles.error}>Last sync error: {localState.lastSyncError}</Text>
        )}
        {quarantinedOps.length > 0 && (
          <>
            <Text style={styles.error}>
              Skipped: {quarantinedOps[0].lastError || 'repeated sync failure'}
            </Text>
            <AppButton
              title="Retry skipped changes"
              variant="secondary"
              onPress={async () => {
                await resetQuarantinedOps();
              }}
              style={styles.checkBtn}
            />
          </>
        )}
        <Text style={[styles.helpText, styles.syncHint]}>
          Everything works offline. Changes made without internet are saved on this phone and
          sync automatically when connection returns.
        </Text>
        <AppButton
          title={syncing ? 'Syncing…' : 'Sync now'}
          onPress={onSyncNow}
          loading={syncing}
          style={styles.checkBtn}
        />
      </View>

      <Text style={styles.section}>Server</Text>
      <View style={styles.card}>
        <InfoRow icon="server" label="API URL" value={API_BASE_URL.replace('http://', '')} />
        <InfoRow
          icon="cloud-done"
          label="Database"
          value={health ? health.database : error ? 'Not reachable' : 'Checking…'}
        />
        {!!health && <InfoRow icon="calendar" label="Today (BS)" value={health.todayBS} />}
        {!!error && <Text style={styles.error}>{error}</Text>}
        <AppButton
          title="Check connection"
          variant="secondary"
          onPress={check}
          loading={checking}
          style={styles.checkBtn}
        />
      </View>

      <Text style={styles.section}>Garage help</Text>
      <View style={styles.card}>
        <Text style={styles.helpTitle}>Searching a vehicle</Text>
        <Text style={styles.helpText}>
          Type the plate any way you like — old plates like “Ba 54 Pa 1234” (नेपालीमा पनि
          “बा ५४ प १२३४”), new plates like “BAGMATI A AA 1234”. Spacing, dashes and case do
          not matter.
        </Text>
        <Text style={styles.helpTitle}>Dates</Text>
        <Text style={styles.helpText}>
          Service dates are shown in Nepali date (Bikram Sambat) first, with the English
          date below it — same as your paper register.
        </Text>
        <Text style={styles.helpTitle}>Same customer, new vehicle?</Text>
        <Text style={styles.helpText}>
          Registering with the same mobile number automatically reuses the customer record.
        </Text>
      </View>

      <Text style={styles.section}>About</Text>
      <View style={styles.card}>
        <InfoRow icon="bicycle" label="App" value="Garage Management" />
        <InfoRow icon="information-circle" label="Version" value="1.0.0" />
        <InfoRow icon="location" label="Made for" value="Repair shops in Nepal" />
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  screen: { backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl },
  section: { fontSize: theme.fontSize.xl, fontWeight: '800', color: theme.colors.text, marginTop: theme.spacing.md, marginBottom: theme.spacing.sm },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    ...theme.shadow,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: 6 },
  rowLabel: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, width: 110 },
  rowValue: { flex: 1, fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text },
  error: { color: theme.colors.error, fontSize: theme.fontSize.sm, marginTop: theme.spacing.sm },
  checkBtn: { marginTop: theme.spacing.sm },
  syncHint: { marginTop: theme.spacing.sm },
  helpTitle: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text, marginTop: theme.spacing.sm },
  helpText: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, lineHeight: 22 },
});
