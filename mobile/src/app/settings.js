import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../auth/supabase';
import { useAuthState } from '../auth/useAuthState';
import { router, useFocusEffect } from 'expo-router';
import { useNetInfo } from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { API_BASE_URL, getHealth, renameGarage } from '../api/client';
import {
  clearLastUserId,
  readLastUserId,
  refreshGarages,
  resetQuarantinedOps,
  switchToDevicePartition,
  syncNow,
  useLocalState,
} from '../data/localStore';
import TextField from '../components/TextField';
import FormScrollView from '../components/FormScrollView';
import AppButton from '../components/AppButton';
import DetailHeader from '../components/DetailHeader';
import { theme } from '../theme';
import { formatBs } from '../utils/nepaliDate';

// Seller support contact (same as store-pos): tap the number to call,
// or use the WhatsApp button which opens a chat via wa.me (977 = Nepal).
const SUPPORT_PHONE = '9742906882';
const SUPPORT_WHATSAPP_URL = `https://wa.me/977${SUPPORT_PHONE}?text=${encodeURIComponent(
  'Namaste! I need help with GarageKhata.'
)}`;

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
  const { isLoaded: authLoaded, isSignedIn, email, name } = useAuthState();
  const [offlineUserId, setOfflineUserId] = useState(null);

  useEffect(() => {
    readLastUserId().then(setOfflineUserId).catch(() => {});
  }, []);
  const localState = useLocalState();
  const net = useNetInfo();
  const [syncing, setSyncing] = useState(false);
  const quarantinedOps = localState.pendingOps.filter((o) => o.quarantined);
  const waitingCount = localState.pendingOps.length - quarantinedOps.length;
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  // Change/set password while signed in (Supabase updateUser). This is
  // what lets a Google-signed-in user later log in with email+password
  // without any reset email round-trip.
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordError, setPasswordError] = useState('');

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
  const [garageNameDraft, setGarageNameDraft] = useState('');
  const [garageNameDirty, setGarageNameDirty] = useState(false);
  const [savingName, setSavingName] = useState(false);

  // Sync the draft with the server name when the garage identity flips
  // (adjust-state-during-render pattern; no effect -> no lint cascade).
  const [syncedGarageId, setSyncedGarageId] = useState(null);
  if (activeGarage && activeGarage._id !== syncedGarageId) {
    setSyncedGarageId(activeGarage._id);
    setGarageNameDraft(activeGarage.name || '');
    setGarageNameDirty(false);
  }

  async function onSaveGarageName() {
    const name = garageNameDraft.trim();
    if (!activeGarage || name.length < 2) return;
    setSavingName(true);
    try {
      await renameGarage(activeGarage._id, name);
      setGarageNameDirty(false);
      await refreshGarages();
    } catch (e) {
      Alert.alert('Could not rename garage', e.message);
    } finally {
      setSavingName(false);
    }
  }

  async function onChangePassword() {
    setPasswordMsg('');
    setPasswordError('');
    if (newPassword.length < 6) {
      return setPasswordError('Password must be at least 6 characters.');
    }
    if (newPassword !== confirmPassword) {
      return setPasswordError('Passwords do not match. Type the same password in both fields.');
    }
    setPasswordBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg('Password changed.');
    } catch (e) {
      setPasswordError(e.message || 'Could not save the password. Check your internet and try again.');
    } finally {
      setPasswordBusy(false);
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

  const subscription = localState.subscription;
  const planLabel = !subscription
    ? 'â€”'
    : subscription.suspended
      ? 'Suspended'
      : subscription.locked
        ? 'Expired'
        : subscription.onGrace
          ? 'Grace period'
          : subscription.plan === 'active'
            ? 'Active (paid)'
            : subscription.plan === 'trial'
              ? 'Free trial'
              : 'â€”';
  let planEndsLabel = 'â€”';
  if (subscription?.planEndsAt) {
    try {
      const bs = formatBs(new Date(subscription.planEndsAt));
      planEndsLabel = `${bs.bsString} (${bs.adString})`;
    } catch {
      planEndsLabel = new Date(subscription.planEndsAt).toLocaleDateString('en-GB');
    }
  }
  const planTimeLeft = !subscription
    ? 'Connect internet to check'
    : subscription.locked
      ? 'Expired'
      : subscription.daysLeft === null || subscription.daysLeft === undefined
        ? 'â€”'
        : subscription.daysLeft <= 0
          ? 'Ends today'
          : `${subscription.daysLeft} day(s) left`;

  return (
    <View style={styles.wrapper}>
      <DetailHeader title="Settings" />
      <FormScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.section}>Account</Text>
      <View style={styles.card}>
        {authLoaded && isSignedIn ? (
          <>
            <InfoRow
              icon="person-circle-outline"
              label="Signed in"
              value={email || name || 'Signed-in user'}
            />
            <InfoRow
              icon="folder-outline"
              label="On this phone"
              value="This account's data"
            />
            <Text style={styles.fieldLabel}>Change password</Text>
            <TextField
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="New password (6+ characters)"
              secureTextEntry
            />
            <TextField
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Type the same password again"
              secureTextEntry
              inputStyle={styles.lastFieldInput}
            />
            {!!passwordError && <Text style={styles.error}>{passwordError}</Text>}
            {!!passwordMsg && <Text style={styles.successText}>{passwordMsg}</Text>}
            <AppButton
              title={passwordBusy ? 'Saving…' : 'Change password'}
              onPress={onChangePassword}
              loading={passwordBusy}
              disabled={passwordBusy}
              style={styles.checkBtn}
            />
            <AppButton
              title="Sign out"
              variant="secondary"
              onPress={async () => {
                // Explicit sign-out: switch to the device partition FIRST
                // (so the bridge never treats this as passive expiry and
                // keeps showing account data), then sign out.
                await switchToDevicePartition();
                await clearLastUserId();
                await supabase.auth.signOut();
              }}
              style={styles.checkBtn}
            />
          </>
        ) : offlineUserId ? (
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
          </>
        ) : (
          <>
            <InfoRow
              icon="folder-outline"
              label="On this phone"
              value="Device data (signed-out)"
            />
            <AppButton
              title="Sign in"
              onPress={() => router.push('/sign-in')}
              style={styles.checkBtn}
            />
          </>
        )}
      </View>

      <Text style={styles.section}>Plan</Text>
      <View style={styles.card}>
        <InfoRow icon="reader-outline" label="Plan" value={planLabel} />
        <InfoRow icon="calendar-outline" label="Access until" value={planEndsLabel} />
        <InfoRow icon="time-outline" label="Time left" value={planTimeLeft} />
        {!!subscription?.onGrace && (
          <InfoRow
            icon="hourglass-outline"
            label="Grace days left"
            value={`${subscription.graceRemaining ?? 0} of 3`}
          />
        )}
      </View>

      <Text style={styles.section}>Garage</Text>
      <View style={styles.card}>
        <InfoRow
          icon="business-outline"
          label="Your garage"
          value={activeGarage ? activeGarage.name : localState.activeGarageId ? 'â€¦' : 'Not set'}
        />
        <View style={styles.newGarageRow}>
          <View style={styles.newGarageInput}>
            <TextField
              label="Garage name"
              value={garageNameDraft}
              onChangeText={(v) => {
                setGarageNameDraft(v);
                setGarageNameDirty(true);
              }}
              placeholder="e.g. Sharma Auto Works"
              inputStyle={styles.lastFieldInput}
            />
          </View>
          <AppButton
            title={savingName ? 'Savingâ€¦' : 'Save'}
            onPress={onSaveGarageName}
            loading={savingName}
            disabled={!activeGarage || garageNameDraft.trim().length < 2 || !garageNameDirty}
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
        <AppButton
          title={syncing ? 'Syncingâ€¦' : 'Sync now'}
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
          value={health ? health.database : error ? 'Not reachable' : 'Checkingâ€¦'}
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
        <Pressable
          onPress={() => void Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {})}
          accessibilityRole="button"
          accessibilityLabel={`Call ${SUPPORT_PHONE}`}
          style={({ pressed }) => [styles.supportRow, pressed && styles.pressed]}
        >
          <Ionicons name="call-outline" size={22} color={theme.colors.primary} />
          <Text style={styles.supportPhone}>{SUPPORT_PHONE}</Text>
        </Pressable>
        <Pressable
          onPress={() => void Linking.openURL(SUPPORT_WHATSAPP_URL).catch(() => {})}
          accessibilityRole="button"
          accessibilityLabel="Chat on WhatsApp"
          style={({ pressed }) => [styles.whatsAppButton, pressed && styles.pressed]}
        >
          <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />
          <Text style={styles.whatsAppLabel}>Chat on WhatsApp</Text>
        </Pressable>
        <Pressable
          onPress={() => void Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {})}
          accessibilityRole="button"
          accessibilityLabel={`Call ${SUPPORT_PHONE}`}
          style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}
        >
          <Ionicons name="call-outline" size={22} color="#FFFFFF" />
          <Text style={styles.callLabel}>Call now</Text>
        </Pressable>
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
                : `Update ${Updates.updateId ? Updates.updateId.slice(0, 8) : 'â€¦'}`
              : 'Built-in (Expo Go/dev)'
          }
        />
        <InfoRow
          icon="time-outline"
          label="Update built"
          value={
            Updates.createdAt
              ? new Date(Updates.createdAt).toLocaleString('en-GB')
              : 'â€”'
          }
        />
      </View>
      </FormScrollView>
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
  fieldLabel: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text, marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
  successText: { color: theme.colors.success, fontSize: theme.fontSize.sm, fontWeight: '700', marginTop: theme.spacing.sm },
  pressed: { opacity: 0.8 },
  helpText: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, lineHeight: 22 },
  supportRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm },
  supportPhone: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  whatsAppButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: '#25D366',
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  whatsAppLabel: { fontSize: theme.fontSize.md, fontWeight: '800', color: '#FFFFFF' },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  callLabel: { fontSize: theme.fontSize.md, fontWeight: '800', color: '#FFFFFF' },
});
