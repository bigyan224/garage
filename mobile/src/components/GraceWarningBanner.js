import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { formatBs } from '../utils/nepaliDate';

// Same seller support number as Settings → Garage help / lock screen.
const SUPPORT_PHONE = '9742906882';
const SUPPORT_WHATSAPP_URL = `https://wa.me/977${SUPPORT_PHONE}?text=${encodeURIComponent(
  'Namaste! I want to renew my GarageKhata plan before it locks.'
)}`;

// Shown while the garage runs on lock-screen grace time: contact and
// subscribe now, or the app locks again when the grace day ends.
export default function GraceWarningBanner({ subscription, onDismiss }) {
  const endsAt = subscription?.planEndsAt ? new Date(subscription.planEndsAt) : null;
  let when = '';
  if (endsAt) {
    const diffMs = endsAt.getTime() - Date.now();
    if (diffMs <= 0) when = 'now';
    else if (diffMs < 86400000) when = `${Math.max(Math.ceil(diffMs / 3600000), 1)} hour(s)`;
    else when = `${Math.ceil(diffMs / 86400000)} day(s)`;
    try {
      when += ` (${formatBs(endsAt).bsString})`;
    } catch {}
  }

  return (
    <View style={styles.banner}>
      <Ionicons name="warning-outline" size={20} color="#FFFFFF" />
      <Text style={styles.text}>
        Grace time only — app locks in {when || 'soon'}. Call or WhatsApp us now to subscribe before it locks again.
      </Text>
      <Pressable
        onPress={() => void Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {})}
        accessibilityRole="button"
        accessibilityLabel={`Call ${SUPPORT_PHONE}`}
        style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      >
        <Ionicons name="call-outline" size={18} color="#FFFFFF" />
      </Pressable>
      <Pressable
        onPress={() => void Linking.openURL(SUPPORT_WHATSAPP_URL).catch(() => {})}
        accessibilityRole="button"
        accessibilityLabel="Chat on WhatsApp to subscribe"
        style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      >
        <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
      </Pressable>
      <Pressable
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel="Dismiss warning"
        style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      >
        <Ionicons name="close" size={18} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.warning,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  text: { flex: 1, fontSize: theme.fontSize.sm, fontWeight: '700', color: '#FFFFFF', lineHeight: 18 },
  iconBtn: { padding: 4 },
  pressed: { opacity: 0.75 },
});
