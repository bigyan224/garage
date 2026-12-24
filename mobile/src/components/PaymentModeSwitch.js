import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';

// Paid / Credit switch used on the service and quick-sale forms.
// Selected side gets only a light tint (green for Paid, red for Credit)
// so the choice is noticeable at a glance without shouting.
export default function PaymentModeSwitch({ value, onChange }) {
  const options = [
    { value: 'paid', label: 'Paid', icon: 'cash-outline', selectedStyle: styles.paidSelected, selectedText: styles.paidText },
    { value: 'credit', label: 'Credit', icon: 'time-outline', selectedStyle: styles.creditSelected, selectedText: styles.creditText },
  ];
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.segment, selected && o.selectedStyle, pressed && styles.pressed]}
          >
            <Ionicons
              name={o.icon}
              size={16}
              color={selected ? (o.value === 'paid' ? theme.colors.success : theme.colors.error) : theme.colors.textMuted}
            />
            <Text style={[styles.label, selected && o.selectedText]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segmented: {
    flexDirection: 'row',
    backgroundColor: theme.colors.border,
    borderRadius: 999,
    padding: 3,
    marginBottom: theme.spacing.md,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  paidSelected: { backgroundColor: theme.colors.successSoft },
  creditSelected: { backgroundColor: theme.colors.errorBackground },
  label: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.textMuted },
  paidText: { color: theme.colors.success },
  creditText: { color: theme.colors.error },
  pressed: { opacity: 0.8 },
});
