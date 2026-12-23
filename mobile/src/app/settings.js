import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, useUser } from '@clerk/expo';
import { router, useFocusEffect } from 'expo-router';
import { useNetInfo } from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { API_BASE_URL, createGarage, getHealth } from '../api/client';
import {
  clearLastClerkId,
  readLastClerkId,
  refreshGarages,
  resetQuarantinedOps,
  switchGarage,
  switchToDevicePartition,
  syncNow,
  useLocalState,
} from '../data/localStore';
import TextField from '../components/TextField';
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
  const { isLoaded: authLoaded, isSignedIn, signOut } = useAuth();
  const { user } = useUser();
  const [offlineClerkId, setOfflineClerkId] = useState(null);

  useEffect(() => {
    readLastClerkId().then(setOfflineClerkId).catch(() => {});
  }, []);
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
      refreshGarages().catch(() => {});
    }, [check])
  );

  const activeGarage = (localState.garages || []).find((g) => g._id === localState.activeGarageId);
  const [newGarageName, setNewGarageName] = useState('');
  const [creating, setCreating] = useState(false);

  async function onSelectGarage(garage) {
    if (garage._id === localState.activeGarageId) return;
    const pending = localState.pendingOps.filter((o) => !o.quarantined).length;
    const doSwitch = async () => {
      await switchGarage(garage._id);
      Alert.alert('Garage switched', `Now showing ${garage.name}.`);
    };
    if (pending > 0) {
      Alert.alert(
        'Unsynced changes',
        `${pending} ${pending === 1 ? 'change is' : 'changes are'} waiting to sync for the current garage. Switching now will discard the local copies — sync first, or continue anyway?`,
        [
          { text: 'Sync first', onPress: async () => { await syncNow(); await doSwitch(); } },
          { text: 'Continue anyway', style: 'destructive', onPress: doSwitch },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }
    await doSwitch();
  }

  async function onCreateGarage() {
    const name = newGarageName.trim();
    if (name.length < 2) return;
    setCreating(true);
    try {
      await createGarage({ name });
      setNewGarageName('');
      await refreshGarages();
    } catch (e) {
      Alert.alert('Could not create garage', e.message);
    } finally {
      setCreating(false);
    }
  }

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
      <Text style={styles.section}>Account</Text>
      <View style={styles.card}>
        {authLoaded && isSignedIn ? (
          <>
            <InfoRow
              icon="person-circle-outline"
              label="Signed in"
              value={user?.primaryEmailAddress?.emailAddress || user?.fullName || 'Clerk user'}
            />
            <InfoRow
              icon="folder-outline"
              label="On this phone"
              value="This account's data"
            />
            <AppButton
              title="Sign out"
              variant="secondary"
              onPress={async () => {
                // Explicit sign-out: switch to the device partition FIRST
                // (so the bridge never treats this as passive expiry and
                // keeps showing account data), then sign out.
                await switchToDevicePartition();
                await clearLastClerkId();
                await signOut();
              }}
              style={styles.checkBtn}
            />
          </>
        ) : offlineClerkId ? (
          <>
            <InfoRow
              icon="person-circle-outline"
              label="Account"
              value="Signed in on this phone (offline)"
            />
            <InfoRow
              icon="folder-outline"
              label="On this phone"
              value="Last account's data"
            />
            <Text style={styles.helpText}>
              Clerk could not be reached just now. Your garage data is saved on this phone
              and will sync when you reconnect — nothing is lost.
            </Text>
          </>
        ) : (
          <>
            <InfoRow
              icon="folder-outline"
              label="On this phone"
              value="Device data (signed-out)"
            />
            <Text style={styles.helpText}>
              Not signed in. You are seeing device-saved data. Sign in to see that
              account&apos;s garage data instead — the two never mix.
            </Text>
            <AppButton
              title="Sign in"
              onPress={() => router.push('/sign-in')}
              style={styles.checkBtn}
            />
          </>
        )}
      </View>

      <Text style={styles.section}>Garage</Text>
      <View style={styles.card}>
        <InfoRow
          icon="business-outline"
          label="Active garage"
          value={activeGarage ? activeGarage.name : localState.activeGarageId ? '…' : 'Not set'}
        />
        {(localState.garages || []).map((g) => {
          const isActive = g._id === localState.activeGarageId;
          return (
            <Pressable
              key={g._id}
              onPress={() => onSelectGarage(g)}
              style={({ pressed }) => [styles.garageRow, pressed && styles.pressed]}
            >
              <Ionicons
                name={isActive ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={isActive ? theme.colors.primary : theme.colors.textMuted}
              />
              <Text style={[styles.garageName, isActive && styles.garageNameActive]}>{g.name}</Text>
              {g.isDefault && <Text style={styles.defaultTag}>Default</Text>}
            </Pressable>
          );
        })}
        <View style={styles.newGarageRow}>
          <View style={styles.newGarageInput}>
            <TextField
              label="New garage name"
              value={newGarageName}
              onChangeText={setNewGarageName}
              placeholder="e.g. Sharma Auto Works"
              inputStyle={styles.lastFieldInput}
            />
          </View>
          <AppButton
            title={creating ? '…' : 'Add'}
            onPress={onCreateGarage}
            loading={creating}
            disabled={newGarageName.trim().length < 2}
            style={styles.addGarageBtn}
          />
        </View>
      </View>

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
        <InfoRow
          icon="cloud-download-outline"
          label="OTA update"
          value={
            Updates.isEnabled
              ? Updates.isEmbeddedLaunch
                ? 'Built-in (no OTA yet)'
                : `Update ${Updates.updateId ? Updates.updateId.slice(0, 8) : '…'}`
              : 'Built-in (Expo Go/dev)'
          }
        />
        <InfoRow
          icon="time-outline"
          label="Update built"
          value={
            Updates.createdAt
              ? new Date(Updates.createdAt).toLocaleString('en-GB')
              : '—'
          }
        />
        {Updates.isEnabled && !Updates.isEmbeddedLaunch && (
          <Text style={styles.helpText}>
            This OTA update (id above, first 8 chars) is running successfully.
            Restart count since launch is tracked by the update system.
          </Text>
        )}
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
  garageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    minHeight: 44,
  },
  garageName: { flex: 1, fontSize: theme.fontSize.md, fontWeight: '600', color: theme.colors.text },
  garageNameActive: { color: theme.colors.primary, fontWeight: '800' },
  defaultTag: { fontSize: 11, fontWeight: '800', color: theme.colors.primary, backgroundColor: theme.colors.primarySoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  newGarageRow: { flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'flex-start', marginTop: theme.spacing.md },
  newGarageInput: { flex: 1 },
  addGarageBtn: { minWidth: 84 },
  lastFieldInput: { marginBottom: 0 },
  pressed: { opacity: 0.8 },
  helpTitle: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text, marginTop: theme.spacing.sm },
  helpText: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, lineHeight: 22 },
});
