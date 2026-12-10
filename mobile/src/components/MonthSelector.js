import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { bsMonthLabel, shiftBsMonth } from '../utils/nepaliDate';

// Prev/next BS month navigator (same pattern as store-pos MonthSelector).
export default function MonthSelector({ bsMonth, onChange }) {
  return (
    <View style={styles.container}>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => onChange(shiftBsMonth(bsMonth, -1))}
        accessibilityLabel="Previous month"
      >
        <Ionicons name="chevron-back" size={24} color={theme.colors.primaryDark} />
      </Pressable>

      <View style={styles.labelBox}>
        <Text style={styles.label}>{bsMonthLabel(bsMonth)}</Text>
        <Text style={styles.sub}>Bikram Sambat</Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => onChange(shiftBsMonth(bsMonth, 1))}
        accessibilityLabel="Next month"
      >
        <Ionicons name="chevron-forward" size={24} color={theme.colors.primaryDark} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },
  button: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 12,
  },
  pressed: { opacity: 0.7 },
  labelBox: { alignItems: 'center' },
  label: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  sub: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted },
});
