import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { vehicleTypeLabel } from '../utils/format';
import NepaliPlate from './NepaliPlate';

function DueChip({ vehicle }) {
  const due = vehicle.nextServiceDue;
  if (!due || typeof due.daysRemaining !== 'number') return null;
  const overdue = due.daysRemaining < 0;
  const soon = !overdue && due.daysRemaining <= 30;
  const label = overdue
    ? `${Math.abs(due.daysRemaining)}d overdue`
    : due.daysRemaining === 0
      ? 'Due today'
      : `Due in ${due.daysRemaining}d`;
  return (
    <View
      style={[
        styles.dueChip,
        overdue ? styles.dueBad : soon ? styles.dueSoon : styles.dueOk,
      ]}
    >
      <Text
        style={[
          styles.dueText,
          overdue ? styles.dueBadText : soon ? styles.dueSoonText : styles.dueOkText,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export default function VehicleCard({ vehicle, onPress }) {
  const customer = vehicle.customer || {};
  const subtitle = [
    vehicleTypeLabel(vehicle.type),
    [vehicle.make, vehicle.model].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable onPress={() => onPress && onPress(vehicle)} style={styles.card}>
      <View style={styles.topRow}>
        <NepaliPlate text={vehicle.registrationNumber} size="sm" />
        <DueChip vehicle={vehicle} />
      </View>
      {!!subtitle && <Text style={styles.sub}>{subtitle}</Text>}
      <View style={styles.row}>
        <Text style={styles.customer}>{customer.name || '—'}</Text>
        {!!customer.phone && <Text style={styles.phone}>{customer.phone}</Text>}
      </View>
      {!!vehicle.lastServiceBS && (
        <View style={styles.lastRow}>
          <Ionicons name="construct" size={14} color={theme.colors.textMuted} />
          <Text style={styles.lastText}>
            Last service {vehicle.lastServiceBS.bsString}
            {typeof vehicle.lastOdometerKm === 'number'
              ? ` · ${vehicle.lastOdometerKm.toLocaleString('en-IN')} km`
              : ''}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    ...theme.shadow,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.sm },
  plate: { flex: 1, fontSize: theme.fontSize.xl, fontWeight: '800', color: theme.colors.primaryDark, letterSpacing: 0.5 },
  sub: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: theme.spacing.sm },
  customer: { fontSize: theme.fontSize.md, fontWeight: '600', color: theme.colors.text },
  phone: { fontSize: theme.fontSize.md, color: theme.colors.textMuted },
  lastRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: theme.spacing.sm },
  lastText: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted },
  dueChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  dueOk: { backgroundColor: theme.colors.successSoft },
  dueSoon: { backgroundColor: theme.colors.warningSoft },
  dueBad: { backgroundColor: theme.colors.errorBackground },
  dueText: { fontSize: 12, fontWeight: '800' },
  dueOkText: { color: theme.colors.success },
  dueSoonText: { color: theme.colors.warning },
  dueBadText: { color: theme.colors.error },
});
