import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';

// Same shape as store-pos StatCard: big accent value on top, muted label below.
export default function StatCard({ label, value, accent = theme.colors.primary }) {
  return (
    <View style={styles.card}>
      <Text style={[styles.value, { color: accent }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    alignItems: 'center',
    ...theme.shadow,
  },
  value: { fontSize: theme.fontSize.xl, fontWeight: '800' },
  label: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: theme.spacing.xs, textAlign: 'center' },
});
