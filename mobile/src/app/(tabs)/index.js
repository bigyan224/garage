import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useNetInfo } from '@react-native-community/netinfo';
import {
  activeServices as selectActiveServices,
  dashboardStats,
  upcomingReminders as selectReminders,
} from '../../data/selectors';
import { isStoreLoaded, useLocalState } from '../../data/localStore';
import NepaliPlate from '../../components/NepaliPlate';
import { EmptyState, LoadingState } from '../../components/StateViews';
import { theme } from '../../theme';
import { formatNPR } from '../../utils/format';

function Metric({ icon, iconColor, iconBg, label, value, valueColor, style }) {
  return (
    <View style={[styles.metric, style]}>
      <View style={styles.metricHead}>
        <View style={[styles.metricIcon, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={16} color={iconColor} />
        </View>
        <Text style={styles.metricLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text
        style={[styles.metricValue, valueColor ? { color: valueColor } : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress, primary }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}
    >
      <View style={[styles.quickIcon, primary ? styles.quickIconPrimary : styles.quickIconSoft]}>
        <Ionicons name={icon} size={22} color={primary ? '#FFFFFF' : theme.colors.primary} />
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

function SectionTitle({ title, actionLabel, onAction }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!actionLabel && (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.seeAll}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function HomeScreen() {
  const state = useLocalState();
  const net = useNetInfo();

  if (!isStoreLoaded()) {
    return <LoadingState message="Loading garage…" />;
  }

  const stats = dashboardStats(state);
  const active = selectActiveServices(state, 5);
  const reminders = selectReminders(state);
  const pending = state.pendingOps.filter((o) => !o.quarantined).length;
  const offline = net.isConnected === false;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.greeting}>Namaste</Text>
      <Text style={styles.greetingSub}>Here&apos;s your garage today.</Text>
      <View style={styles.dateChip}>
        <Ionicons name="calendar-outline" size={15} color={theme.colors.primary} />
        <Text style={styles.dateChipText}>
          {stats.todayBS.bsString} · {stats.todayBS.adString}
        </Text>
      </View>

      {(offline || pending > 0) && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={16} color={theme.colors.warning} />
          <Text style={styles.offlineText}>
            {offline
              ? pending > 0
                ? `Offline — ${pending} ${pending === 1 ? 'change' : 'changes'} saved, will sync when connected`
                : 'Offline — everything is saved on this phone'
              : `${pending} ${pending === 1 ? 'change' : 'changes'} waiting to sync…`}
          </Text>
        </View>
      )}

      {/* Today's money */}
      <View style={styles.moneyCard}>
        <View style={styles.moneyRow}>
          <Metric
            icon="cash"
            iconColor={theme.colors.success}
            iconBg={theme.colors.successSoft}
            label="Money received"
            value={formatNPR(stats.moneyReceivedToday)}
            valueColor={theme.colors.success}
            style={styles.metricCellBorderR}
          />
          <Metric
            icon="trending-up"
            iconColor={theme.colors.primary}
            iconBg={theme.colors.primarySoft}
            label="Sales today"
            value={formatNPR(stats.salesToday)}
            style={styles.metricCell}
          />
        </View>
        <View style={[styles.moneyRow, styles.moneyRowBorder]}>
          <Metric
            icon="wallet"
            iconColor={theme.colors.error}
            iconBg={theme.colors.errorBackground}
            label="Expenses"
            value={formatNPR(stats.expensesToday)}
            valueColor={theme.colors.error}
            style={styles.metricCellBorderR}
          />
          <Metric
            icon="time"
            iconColor={theme.colors.warning}
            iconBg={theme.colors.warningSoft}
            label="Pending dues"
            value={formatNPR(stats.pendingDues)}
            valueColor={stats.pendingDues > 0 ? theme.colors.warning : undefined}
            style={styles.metricCell}
          />
        </View>
      </View>

      {/* Quick actions */}
      <View style={styles.quickGrid}>
        <View style={styles.quickRowLine}>
          <QuickAction
            icon="construct"
            label="New Service"
            primary
            onPress={() => router.push('/vehicles')}
          />
          <QuickAction icon="search" label="Find Vehicle" onPress={() => router.push('/vehicles')} />
        </View>
        <View style={styles.quickRowLine}>
          <QuickAction icon="cart" label="Quick Sale" onPress={() => router.push('/quick-sale')} />
          <QuickAction icon="wallet" label="Add Expense" onPress={() => router.push('/add-expense')} />
        </View>
      </View>

      {/* Active services */}
      <SectionTitle
        title="Active services"
        actionLabel={active.length ? 'See all' : undefined}
        onAction={() => router.push('/reports')}
      />
      {active.length === 0 ? (
        <View style={styles.emptyCard}>
          <EmptyState message="No vehicle is in the workshop right now." />
        </View>
      ) : (
        active.map((r) => (
          <Pressable
            key={r._id}
            onPress={() =>
              router.push({ pathname: '/vehicles/[id]', params: { id: r.vehicle._id } })
            }
            style={({ pressed }) => [styles.activeRow, pressed && styles.pressed]}
          >
            <View style={styles.activeText}>
              <NepaliPlate text={r.vehicle.registrationNumber} size="sm" />
              <Text style={styles.activeSub} numberOfLines={1}>
                {r.serviceDateBS?.bsString}
                {r.customerComplaint ? ` · ${r.customerComplaint}` : r.workPerformed ? ` · ${r.workPerformed}` : ''}
              </Text>
            </View>
            <View style={styles.activeRight}>
              <Text style={styles.activeTotal}>{formatNPR(r.totalCost)}</Text>
              <View style={styles.activeChip}>
                <Text style={styles.activeChipText}>In progress</Text>
              </View>
            </View>
          </Pressable>
        ))
      )}

      {/* Reminders */}
      <SectionTitle title="Upcoming reminders" />
      {reminders.length === 0 ? (
        <View style={styles.emptyCard}>
          <EmptyState message="No service reminders due in the next 30 days." />
        </View>
      ) : (
        reminders.slice(0, 5).map((r) => {
          const overdue = r.daysRemaining < 0;
          return (
            <Pressable
              key={r.vehicle._id}
              onPress={() =>
                router.push({ pathname: '/vehicles/[id]', params: { id: r.vehicle._id } })
              }
              style={({ pressed }) => [styles.reminderRow, pressed && styles.pressed]}
            >
              <View style={[styles.reminderIcon, overdue ? styles.reminderIconBad : styles.reminderIconOk]}>
                <Ionicons name="notifications" size={20} color={overdue ? theme.colors.error : theme.colors.warning} />
              </View>
              <View style={styles.reminderText}>
                <NepaliPlate text={r.vehicle.registrationNumber} size="sm" />
                <Text style={styles.reminderSub} numberOfLines={1}>
                  {r.vehicle.customer?.name || ''} · due {r.dueBS?.bsString}
                </Text>
              </View>
              <View style={[styles.reminderChip, overdue ? styles.reminderChipBad : styles.reminderChipOk]}>
                <Text style={[styles.reminderChipText, overdue ? styles.reminderChipBadText : styles.reminderChipOkText]}>
                  {overdue
                    ? `${Math.abs(r.daysRemaining)}d overdue`
                    : r.daysRemaining === 0
                      ? 'Today'
                      : `in ${r.daysRemaining}d`}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl },
  greeting: { fontSize: 28, fontWeight: '800', color: theme.colors.text, letterSpacing: -0.3 },
  greetingSub: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, marginTop: 2 },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: theme.spacing.sm,
    gap: 6,
  },
  dateChipText: { color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '700' },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.warningSoft,
    borderRadius: theme.radius,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  offlineText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.warning },

  moneyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: theme.spacing.md,
    overflow: 'hidden',
    ...theme.shadow,
  },
  moneyRow: { flexDirection: 'row' },
  moneyRowBorder: { borderTopWidth: 1, borderTopColor: theme.colors.border },
  metric: {
    flex: 1,
    minHeight: 92,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    justifyContent: 'center',
  },
  metricCell: {},
  metricCellBorderR: { borderRightWidth: 1, borderRightColor: theme.colors.border },
  metricHead: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  metricIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: { flex: 1, fontSize: 13, color: theme.colors.textMuted, fontWeight: '700' },
  metricValue: { fontSize: 20, fontWeight: '800', color: theme.colors.text, marginTop: theme.spacing.sm },

  quickGrid: { marginTop: theme.spacing.md, gap: theme.spacing.sm },
  quickRowLine: { flexDirection: 'row', gap: theme.spacing.sm },
  quickAction: {
    flex: 1,
    minHeight: 88,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    ...theme.shadow,
  },
  quickIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  quickIconSoft: { backgroundColor: theme.colors.primarySoft },
  quickIconPrimary: { backgroundColor: theme.colors.primary },
  quickLabel: { fontSize: 15, fontWeight: '700', color: theme.colors.text, textAlign: 'center' },
  pressed: { opacity: 0.8 },

  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  seeAll: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.primary },
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },

  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
    ...theme.shadow,
  },
  reminderIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  reminderIconOk: { backgroundColor: theme.colors.warningSoft },
  reminderIconBad: { backgroundColor: theme.colors.errorBackground },
  reminderText: { flex: 1 },
  reminderPlate: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text },
  reminderSub: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 1 },
  reminderChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  reminderChipOk: { backgroundColor: theme.colors.warningSoft },
  reminderChipBad: { backgroundColor: theme.colors.errorBackground },
  reminderChipText: { fontSize: 12, fontWeight: '800' },
  reminderChipOkText: { color: theme.colors.warning },
  reminderChipBadText: { color: theme.colors.error },

  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
    ...theme.shadow,
  },
  activeText: { flex: 1 },
  activeSub: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 5 },
  activeRight: { alignItems: 'flex-end', gap: 4 },
  activeTotal: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text },
  activeChip: { backgroundColor: theme.colors.warningSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  activeChipText: { fontSize: 11, fontWeight: '800', color: theme.colors.warning },
});
