import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { VEHICLE_TYPES } from '../utils/vehicleTypes';
import ScooterIcon from './ScooterIcon';

// Button-style vehicle type switch: each option is a real button with
// its icon; the selected one gets only a very light tint (different
// per type) so types are distinguishable at a glance.
export default function VehicleTypeSwitch({ value, onChange }) {
  return (
    <View style={styles.row}>
      {VEHICLE_TYPES.map((t) => {
        const selected = value === t.value;
        return (
          <Pressable
            key={t.value}
            onPress={() => onChange(t.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={t.label}
            style={({ pressed }) => [
              styles.btn,
              selected && { backgroundColor: t.tint, borderColor: t.tintBorder },
              pressed && styles.pressed,
            ]}
          >
            {t.value === 'scooter' ? (
              <ScooterIcon size={24} color={selected ? theme.colors.primary : theme.colors.textMuted} />
            ) : (
              <Ionicons
                name={t.icon}
                size={22}
                color={selected ? theme.colors.primary : theme.colors.textMuted}
              />
            )}
            <Text style={[styles.label, selected && styles.labelSelected]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  btn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 58,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
  },
  label: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.textMuted },
  labelSelected: { color: theme.colors.primary },
  pressed: { opacity: 0.8 },
});
