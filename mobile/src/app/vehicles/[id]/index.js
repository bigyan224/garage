
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { getServicesForVehicle, getVehicleById } from '../../../data/selectors';
import { isStoreLoaded, updateService, useLocalState } from '../../../data/localStore';
import AppButton from '../../../components/AppButton';
import DetailHeader from '../../../components/DetailHeader';
import FormScrollView from '../../../components/FormScrollView';
import NepaliPlate from '../../../components/NepaliPlate';
import ServiceRecordCard from '../../../components/ServiceRecordCard';
import { EmptyState, ErrorState, LoadingState } from '../../../components/StateViews';
import { theme } from '../../../theme';
import { vehicleTypeLabel } from '../../../utils/format';

function dueLabel(days) {
  if (typeof days !== 'number') return '—';
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Due today';
  return `in ${days} days`;
}

function initials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

function DueChip({ vehicle }) {
  const due = vehicle.nextServiceDue;
  if (!due || typeof due.daysRemaining !== 'number') return null;
  const overdue = due.daysRemaining < 0;
  const soon = !overdue && due.daysRemaining <= 30;
  return (
    <View style={[styles.dueChip, overdue ? styles.dueBad : soon ? styles.dueSoon : styles.dueOk]}>
      <Text style={[styles.dueText, overdue ? styles.dueBadText : soon ? styles.dueSoonText : styles.dueOkText]}>
        {dueLabel(due.daysRemaining)}
      </Text>
    </View>
  );
}

export default function VehicleProfileScreen() {
  const { id } = useLocalSearchParams();
  const vehicleId = typeof id === 'string' ? id : '';
  const state = useLocalState();
  const vehicle = getVehicleById(state, vehicleId);
  const records = vehicle ? getServicesForVehicle(state, vehicle._id) : [];

  async function applyRecordUpdate(record, payload) {
    await updateService(vehicleId, record.clientId || record._id, payload);
  }

  const headerTitle = vehicle?.registrationNumber || 'Vehicle';

  if (!isStoreLoaded())
    return (
      <View style={styles.wrapper}>
        <DetailHeader title="Vehicle" />
        <LoadingState message="Loading vehicle…" />
      </View>
    );
  if (!vehicle)
    return (
      <View style={styles.wrapper}>
        <DetailHeader title="Vehicle" />
        <ErrorState message="Vehicle not found on this phone." />
      </View>
    );

  const customer = vehicle.customer || {};
  const details = [
    vehicleTypeLabel(vehicle.type),
    [vehicle.make, vehicle.model].filter(Boolean).join(' '),
    vehicle.color,
    vehicle.year ? String(vehicle.year) : '',
  ].filter(Boolean);

  return (
    <View style={styles.wrapper}>
      <DetailHeader title={headerTitle} />
      <FormScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {/* Vehicle summary */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <NepaliPlate text={vehicle.registrationNumber} size="lg" />
            <View style={styles.summaryActions}>
              <DueChip vehicle={vehicle} />
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/vehicles/[id]/edit-vehicle', params: { id: vehicleId } })
                }
                style={({ pressed }) => [styles.editVehicleBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Edit vehicle and owner information"
              >
                <Ionicons name="create-outline" size={16} color={theme.colors.primary} />
                <Text style={styles.editVehicleText}>Edit vehicle</Text>
              </Pressable>
            </View>
          </View>
          {!!details.length && <Text style={styles.details}>{details.join(' · ')}</Text>}
        </View>

        {/* Owner */}
        <View style={styles.card}>
          <View style={styles.ownerRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(customer.name)}</Text>
            </View>
            <View style={styles.ownerText}>
              <Text style={styles.ownerLabel}>Owner</Text>
              <Text style={styles.ownerName}>{customer.name || '—'}</Text>
              {!!customer.address && (
                <Text style={styles.ownerAddress} numberOfLines={1}>
                  {customer.address}
                </Text>
              )}
              {!!customer.notes && (
                <Text style={styles.ownerAddress} numberOfLines={2}>
                  {customer.notes}
                </Text>
              )}
            </View>
            {!!customer.phone && (
              <Pressable
                onPress={() => Linking.openURL(`tel:${customer.phone}`)}
                style={({ pressed }) => [styles.callBtn, pressed && styles.pressed]}
              >
                <Ionicons name="call" size={19} color={theme.colors.primary} />
              </Pressable>
            )}
          </View>
          {!!customer.phone && (
            <Pressable
              onPress={() => Linking.openURL(`tel:${customer.phone}`)}
              style={styles.phoneRow}
            >
              <Text style={styles.phoneText}>{customer.phone}</Text>
              <Text style={styles.phoneHint}>Tap to call</Text>
            </Pressable>
          )}
        </View>

        {/* Odometer + next due */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.statIconBlue]}>
              <Ionicons name="speedometer-outline" size={18} color={theme.colors.primary} />
            </View>
            <Text style={styles.statLabel}>Last odometer</Text>
            <Text style={styles.statValue}>
              {typeof vehicle.lastOdometerKm === 'number'
                ? `${vehicle.lastOdometerKm.toLocaleString('en-IN')} km`
                : '—'}
            </Text>
            {!!vehicle.lastServiceBS && (
              <Text style={styles.statSub}>on {vehicle.lastServiceBS.bsString}</Text>
            )}
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.statIconAmber]}>
              <Ionicons name="calendar-outline" size={18} color={theme.colors.warning} />
            </View>
            <Text style={styles.statLabel}>Next service due</Text>
            <Text style={styles.statValue}>
              {vehicle.nextServiceDue ? dueLabel(vehicle.nextServiceDue.daysRemaining) : '—'}
            </Text>
            {!!vehicle.nextServiceDue?.bs && (
              <Text style={styles.statSub}>{vehicle.nextServiceDue.bs.bsString}</Text>
            )}
          </View>
        </View>

        <AppButton
          title="+ Add service record"
          onPress={() =>
            router.push({ pathname: '/vehicles/[id]/add-service', params: { id: vehicleId } })
          }
        />

        {/* History */}
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Service history &amp; bills</Text>
          <View style={styles.countChip}>
            <Text style={styles.countChipText}>{records.length}</Text>
          </View>
        </View>
        {records.length === 0 ? (
          <View style={styles.emptyCard}>
            <EmptyState message="No services yet for this vehicle." />
          </View>
        ) : (
          records.map((r) => (
            <ServiceRecordCard
              key={r._id}
              record={r}
              onMarkCompleted={(rec) => applyRecordUpdate(rec, { status: 'completed' })}
              onRecordPayment={(rec, amountPaid) => applyRecordUpdate(rec, { amountPaid })}
              onEdit={(rec) =>
                router.push({
                  pathname: '/vehicles/[id]/edit-service',
                  params: { id: vehicleId, recordId: rec._id },
                })
              }
            />
          ))
        )}
      </FormScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  screen: { backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl },

  summaryCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    ...theme.shadow,
  },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.sm },
  summaryActions: { alignItems: 'flex-end', gap: theme.spacing.sm },
  editVehicleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: theme.colors.primarySoft,
  },
  editVehicleText: { fontSize: theme.fontSize.sm, fontWeight: '800', color: theme.colors.primary },
  plate: { flex: 1, fontSize: 24, fontWeight: '800', color: theme.colors.text, letterSpacing: 0.3 },
  details: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, marginTop: 3 },

  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    ...theme.shadow,
  },
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.primary },
  ownerText: { flex: 1 },
  ownerLabel: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.textMuted },
  ownerName: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text, marginTop: 1 },
  ownerAddress: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 1 },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
  },
  phoneText: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text },
  phoneHint: { fontSize: theme.fontSize.sm, color: theme.colors.primary, fontWeight: '700' },
  pressed: { opacity: 0.8 },

  statsRow: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    ...theme.shadow,
  },
  statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: theme.spacing.sm },
  statIconBlue: { backgroundColor: theme.colors.primarySoft },
  statIconAmber: { backgroundColor: theme.colors.warningSoft },
  statLabel: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.textMuted },
  statValue: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text, marginTop: 3 },
  statSub: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 2 },

  historyHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm },
  historyTitle: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  countChip: { backgroundColor: theme.colors.primarySoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  countChipText: { fontSize: 12, fontWeight: '800', color: theme.colors.primary },
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },

  dueChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  dueOk: { backgroundColor: theme.colors.successSoft },
  dueSoon: { backgroundColor: theme.colors.warningSoft },
  dueBad: { backgroundColor: theme.colors.errorBackground },
  dueText: { fontSize: 12, fontWeight: '800' },
  dueOkText: { color: theme.colors.success },
  dueSoonText: { color: theme.colors.warning },
  dueBadText: { color: theme.colors.error },
});
