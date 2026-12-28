import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { TERMS_URL, PRIVACY_URL, TERMS_VERSION } from '../config';
import { acceptCurrentTerms, useLocalState } from '../data/localStore';
import { theme } from '../theme';

// ấm First-run legal gate (store-pos pattern): one checkbox + links to
// the hosted terms/privacy pages. Acceptance is recorded server-side
// (all devices) and cached locally for offline boots. Shown whenever
// the garage's accepted version is below TERMS_VERSION — including
// after future terms bumps.
export default function TermsGate() {
  const insets = useSafeAreaInsets();
  const state = useLocalState();
  const garageName =
    state.garages?.find((g) => g._id === state.activeGarageId)?.name || 'Your garage';
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openTerms = () => void WebBrowser.openBrowserAsync(TERMS_URL);
  const openPrivacy = () => void WebBrowser.openBrowserAsync(PRIVACY_URL);

  async function agree() {
    if (busy || !checked) return;
    setError('');
    setBusy(true);
    try {
      await acceptCurrentTerms(TERMS_VERSION);
      // Subscription now carries the version -> AppGate swaps to the app.
    } catch (e) {
      setError(e.message || 'Could not record acceptance. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + theme.spacing.xl, paddingBottom: insets.bottom + theme.spacing.xl },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>{garageName}</Text>
      <Text style={styles.title}>सेवाका सर्तहरू</Text>
      <Text style={styles.intro}>
        GarageKhata प्रयोग गर्नुअघि कृपया हाम्रा सर्तहरू हेरेर स्वीकार गर्नुहोस्।
      </Text>

      <View style={styles.card}>
        <Text style={styles.point}>
          • १५ दिन निःशुल्क परीक्षण, त्यसपछि सदस्यता (नवीकरण विक्रेताबाट)। म्याद सकिए
          रेकर्ड रोकिन्छ — मेटिँदैन, नवीकरणपछि फेरि खुल्छ।
        </Text>
        <Text style={styles.point}>
          • तपाईंका रेकर्ड तपाईंका हुन्; अफलाइन काम र सिङ्कका लागि हाम्रा सर्भरमा
          भण्डारण हुन्छन्।
        </Text>
        <Text style={styles.point}>
          • बिलका विवरण र कर अनुपालन (PAN/VAT सहित) तपाईंको जिम्मेवारी हो।
        </Text>
        <Pressable onPress={openTerms} accessibilityRole="link">
          <Text style={styles.link}>पूरा सेवाका सर्तहरू पढ्नुहोस् →</Text>
        </Pressable>
        <Pressable onPress={openPrivacy} accessibilityRole="link">
          <Text style={styles.link}>गोपनीयता नीति पढ्नुहोस् →</Text>
        </Pressable>
      </View>

      <Pressable
        style={styles.checkRow}
        onPress={() => setChecked((c) => !c)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
      >
        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
          {checked ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
        </View>
        <Text style={styles.checkLabel}>
          मैले सेवाका सर्तहरू र गोपनीयता नीति पढेँ र स्वीकार गरेँ।
        </Text>
      </Pressable>

      {!!error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        onPress={() => void agree()}
        disabled={!checked || busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: !checked || busy }}
        style={({ pressed }) => [
          styles.agreeBtn,
          (!checked || busy) && styles.agreeBtnDisabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.agreeLabel}>{busy ? 'रेकर्ड गर्दैछ…' : 'स्वीकार छ — अगाडि बढ्नुहोस्'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.lg },
  eyebrow: {
    fontSize: theme.fontSize.sm,
    fontWeight: '800',
    color: theme.colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: theme.spacing.xs,
  },
  title: { fontSize: theme.fontSize.xxl, fontWeight: '800', color: theme.colors.text },
  intro: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    ...theme.shadow,
  },
  point: { fontSize: theme.fontSize.md, color: theme.colors.text, marginBottom: theme.spacing.sm, lineHeight: 24 },
  link: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.primary, marginTop: theme.spacing.sm },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.md, marginBottom: theme.spacing.lg },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  checkLabel: { flex: 1, fontSize: theme.fontSize.md, fontWeight: '600', color: theme.colors.text, lineHeight: 24 },
  error: { fontSize: theme.fontSize.sm, color: theme.colors.error, marginBottom: theme.spacing.md },
  agreeBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agreeBtnDisabled: { opacity: 0.45 },
  agreeLabel: { fontSize: theme.fontSize.md, fontWeight: '800', color: '#FFFFFF' },
  pressed: { opacity: 0.85 },
});
