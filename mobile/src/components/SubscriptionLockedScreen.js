import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../auth/supabase';
import {
  clearLastUserId,
  extendGraceDay,
  refreshGarages,
  switchToDevicePartition,
  syncNow,
  useLocalState,
} from '../data/localStore';
import { theme } from '../theme';
import { formatBs } from '../utils/nepaliDate';

// Same seller support number as Settings â†’ Garage help.
const SUPPORT_PHONE = '9742906882';
const SUPPORT_WHATSAPP_URL = `https://wa.me/977${SUPPORT_PHONE}?text=${encodeURIComponent(
  'Namaste! I want to renew my GarageKhata plan.'
)}`;

function titleFor(subscription) {
  if (subscription?.suspended) return 'Garage suspended';
  return 'Your free trial has ended';
}

function messageFor(subscription, garageName) {
  if (subscription?.suspended) {
    return `${garageName} has been stopped by the seller. Your garage data is safe and nothing is deleted â€” contact us to restore access.`;
  }
  if (subscription?.planEndsAt) {
    return `The 15-day free trial for ${garageName} has ended. Your garage data is safe and nothing is deleted â€” contact us to renew and keep using GarageKhata.`;
  }
  return 'Your GarageKhata plan has ended. Your garage data is safe and nothing is deleted â€” contact us to renew.';
}

export default function SubscriptionLockedScreen() {
  const signOut = () => supabase.auth.signOut();
  const state = useLocalState();
  const subscription = state.subscription;
  const garageName = state.garages?.find((g) => g._id === state.activeGarageId)?.name || 'Your garage';
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [extending, setExtending] = useState(false);
  const [extendError, setExtendError] = useState('');

  // Grace extensions: expired (never suspended) garages may claim +1 day
  // from here, up to the server cap. Undefined remaining = older cached
  // payload â€” let the server decide.
  const graceRemaining = subscription?.graceRemaining;
  const canExtend =
    !subscription?.suspended && (graceRemaining === undefined || graceRemaining > 0);

  async function onExtendOneDay() {
    setExtending(true);
    setExtendError('');
    try {
      await extendGraceDay();
      // Subscription clears the lock in local state -> AppGate swaps
      // back to the app (with the grace warning banner).
    } catch (e) {
      setExtendError(e.message || 'Could not extend. Please contact us to renew.');
    } finally {
      setExtending(false);
    }
  }

  let endLabel = '';
  if (subscription?.planEndsAt) {
    try {
      const bs = formatBs(new Date(subscription.planEndsAt));
      endLabel = `Plan ended: ${bs.bsString} (${bs.adString})`;
    } catch {
      endLabel = `Plan ended: ${new Date(subscription.planEndsAt).toLocaleDateString('en-GB')}`;
    }
  }

  async function onCheckAgain() {
    setChecking(true);
    setCheckError('');
    try {
      await refreshGarages();
      // If the admin extended the plan, refreshGarages clears the lock;
      // kick a sync so queued offline work flows again.
      await syncNow().catch(() => {});
    } catch (e) {
      setCheckError(e.message || 'Could not reach the server. Check your internet and try again.');
    } finally {
      setChecking(false);
    }
  }

  async function onSignOut() {
    try {
      await switchToDevicePartition();
      await clearLastUserId();
      await signOut();
    } catch {}
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.iconWrap}>
        <Ionicons name="lock-closed" size={44} color="#FFFFFF" />
      </View>
      <Text style={styles.title}>{titleFor(subscription)}</Text>
      <Text style={styles.message}>{messageFor(subscription, garageName)}</Text>
      {!!endLabel && <Text style={styles.endLabel}>{endLabel}</Text>}
      {!!checkError && <Text style={styles.error}>{checkError}</Text>}
      {!!extendError && <Text style={styles.error}>{extendError}</Text>}

      {canExtend ? (
        <>
          <Pressable
            onPress={() => void onExtendOneDay()}
            accessibilityRole="button"
            accessibilityLabel="Extend one day"
            style={({ pressed }) => [styles.graceButton, pressed && styles.pressed]}
          >
            <Ionicons name="hourglass-outline" size={22} color="#FFFFFF" />
            <Text style={styles.buttonLabel}>{extending ? 'Extendingâ€¦' : 'Extend 1 more day'}</Text>
          </Pressable>
          <Text style={styles.graceNote}>
            {graceRemaining !== undefined
              ? `1 extra day to finish your work. Grace days left: ${graceRemaining} of 3.`
              : '1 extra day to finish your work.'}
          </Text>
        </>
      ) : null}

      <Pressable
        onPress={() => void Linking.openURL(SUPPORT_WHATSAPP_URL).catch(() => {})}
        accessibilityRole="button"
        accessibilityLabel="Chat on WhatsApp to renew"
        style={({ pressed }) => [styles.whatsAppButton, pressed && styles.pressed]}
      >
        <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />
        <Text style={styles.buttonLabel}>WhatsApp to renew</Text>
      </Pressable>
      <Pressable
        onPress={() => void Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {})}
        accessibilityRole="button"
        accessibilityLabel={`Call ${SUPPORT_PHONE} to renew`}
        style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}
      >
        <Ionicons name="call-outline" size={22} color="#FFFFFF" />
        <Text style={styles.buttonLabel}>Call {SUPPORT_PHONE}</Text>
      </Pressable>
      <Pressable
        onPress={() => void onCheckAgain()}
        accessibilityRole="button"
        accessibilityLabel="Check again"
        style={({ pressed }) => [styles.checkButton, pressed && styles.pressed]}
      >
        <Ionicons name="refresh-outline" size={20} color={theme.colors.primary} />
        <Text style={styles.checkLabel}>{checking ? 'Checkingâ€¦' : 'I have renewed â€” check again'}</Text>
      </Pressable>
      <Pressable
        onPress={() => void onSignOut()}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        style={({ pressed }) => [styles.signOutButton, pressed && styles.pressed]}
      >
        <Text style={styles.signOutLabel}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.lg, paddingTop: theme.spacing.xl, alignItems: 'stretch' },
  iconWrap: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: theme.colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: theme.spacing.lg,
  },
  title: { fontSize: theme.fontSize.xxl, fontWeight: '800', color: theme.colors.text, textAlign: 'center' },
  message: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, lineHeight: 23, textAlign: 'center', marginTop: theme.spacing.sm },
  endLabel: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.error, textAlign: 'center', marginTop: theme.spacing.md },
  error: { fontSize: theme.fontSize.sm, color: theme.colors.error, textAlign: 'center', marginTop: theme.spacing.md },
  whatsAppButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: '#25D366',
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  buttonLabel: { fontSize: theme.fontSize.md, fontWeight: '800', color: '#FFFFFF' },
  checkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  checkLabel: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.primary },
  signOutButton: { alignItems: 'center', paddingVertical: theme.spacing.sm },
  signOutLabel: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.textMuted },
  graceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.warning,
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  graceNote: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, textAlign: 'center', marginTop: theme.spacing.sm },
  pressed: { opacity: 0.8 },
});
