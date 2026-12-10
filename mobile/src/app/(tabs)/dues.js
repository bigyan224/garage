import { Alert, FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  isStoreLoaded,
  syncNow,
  updateSalePayment,
  updateService,
  useLocalState,
} from '../../data/localStore';
import { pendingDues as selectPendingDues } from '../../data/selectors';
import NepaliPlate from '../../components/NepaliPlate';
import { LoadingState } from '../../components/StateViews';
import { theme } from '../../theme';
import { formatNPR } from '../../utils/format';

function ageLabel(days) {
  if (typeof days !== 'number') return '';
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day old';
  return `${days} days old`;
}

function whatsappNumber(phone) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.startsWith('977') ? digits : `977${digits}`;
}

// Dues hub (adapted from store-pos Pending screen): money customers owe,
// oldest first, with Mark Paid + WhatsApp remind actions.
export default function DuesScreen() {
  const state = useLocalState();

  async function markPaid(item) {
    try {
      if (item.kind === 'service') {
        await updateService(item.vehicleId, item.id, { amountPaid: item.totalCost });
      } else {
        await updateSalePayment(item.id, item.totalCost);
      }
    } catch (e) {
      Alert.alert('Payment failed', e.message);
    }
  }

  function confirmMarkPaid(item) {
    Alert.alert(
      'Mark as paid?',
      `${item.label} — ${formatNPR(item.dueAmount)} due. Mark the full ${formatNPR(item.totalCost)} as paid?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Mark Paid', onPress: () => markPaid(item) },
      ]
    );
  }

  function remind(item) {
    const phone = whatsappNumber(item.customerPhone);
    if (!phone) return;
    const name = item.customerName ? ` ${item.customerName} ji` : '';
    const msg = `Namaste${name}, your garage bill of ${formatNPR(item.dueAmount)} is pending. Please visit the garage when convenient. Thank you!`;
    Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`);
  }

  if (!isStoreLoaded()) return <LoadingState message="Loading dues…" />;
  const data = selectPendingDues(state);

  const items = data.items || [];

  return (
    <View style={styles.screen}>
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>To receive</Text>
          <Text style={[styles.summaryValue, styles.receivableValue]}>
            {formatNPR(data.totalReceivable)}
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Overdue (30+ days)</Text>
          <Text
            style={[
              styles.summaryValue,
              data.overdueTotal > 0 ? styles.payableValue : styles.summaryValueOk,
            ]}
          >
            {formatNPR(data.overdueTotal)}
          </Text>
        </View>
      </View>

      {data.overdueCount > 0 && (
        <View style={styles.overdueBanner}>
          <Ionicons name="warning" size={18} color={theme.colors.error} />
          <Text style={styles.overdueText}>
            {data.overdueCount} {data.overdueCount === 1 ? 'bill' : 'bills'} overdue ·{' '}
            {formatNPR(data.overdueTotal)}
          </Text>
        </View>
      )}

      <FlatList
        contentContainerStyle={styles.listContent}
        refreshing={false}
        onRefresh={() => syncNow().catch(() => {})}
        data={items}
        keyExtractor={(i) => `${i.kind}-${i.id}`}
        ListHeaderComponent={<Text style={styles.sectionTitle}>To receive ({items.length})</Text>}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Nothing to receive. All bills are paid.</Text>
        }
        renderItem={({ item }) => {
          const overdue = item.ageDays > 30;
          return (
            <View style={styles.card}>
              <Pressable
                onPress={() =>
                  item.vehicleId &&
                  router.push({ pathname: '/vehicles/[id]', params: { id: item.vehicleId } })
                }
                style={styles.row}
              >
                <View style={styles.rowText}>
                  {item.kind === 'service' ? (
                    <NepaliPlate text={item.label} size="sm" />
                  ) : (
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {item.label}
                    </Text>
                  )}
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {item.dateBS?.bsString}
                    {item.customerName ? ` · ${item.customerName}` : ''}
                  </Text>
                </View>
                <View style={styles.amountBox}>
                  <Text style={styles.amount}>{formatNPR(item.dueAmount)}</Text>
                  <Text style={styles.amountSub}>due</Text>
                </View>
              </Pressable>

              <View style={styles.footer}>
                <Text style={[styles.ageText, overdue && styles.ageTextBad]}>
                  {ageLabel(item.ageDays)}
                </Text>
                <View style={styles.actions}>
                  {!!whatsappNumber(item.customerPhone) && (
                    <Pressable
                      onPress={() => remind(item)}
                      style={({ pressed }) => [styles.action, styles.remindAction, pressed && styles.pressed]}
                    >
                      <Ionicons name="logo-whatsapp" size={15} color={theme.colors.success} />
                      <Text style={styles.remindText}>Remind</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => confirmMarkPaid(item)}
                    style={({ pressed }) => [styles.action, styles.paidAction, pressed && styles.pressed]}
                  >
                    <Text style={styles.paidText}>Mark Paid</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background, paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.md },

  summaryRow: { flexDirection: 'row', gap: theme.spacing.md, marginBottom: theme.spacing.md },
  summaryCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    ...theme.shadow,
  },
  summaryLabel: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '600' },
  summaryValue: { fontSize: theme.fontSize.xl, fontWeight: '800', marginTop: theme.spacing.xs },
  receivableValue: { color: theme.colors.warning },
  payableValue: { color: theme.colors.error },
  summaryValueOk: { color: theme.colors.success },

  overdueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.errorBackground,
    borderRadius: theme.radius,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  overdueText: { color: theme.colors.error, fontSize: theme.fontSize.md, fontWeight: '800' },

  listContent: { paddingBottom: theme.spacing.xl },
  sectionTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '800',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  emptyText: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, marginBottom: theme.spacing.md },

  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    ...theme.shadow,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  rowText: { flex: 1 },
  rowTitle: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text },
  rowMeta: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 2 },
  amountBox: { alignItems: 'flex-end' },
  amount: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  amountSub: { fontSize: 11, color: theme.colors.textMuted, fontWeight: '700' },

  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: theme.spacing.md },
  ageText: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '600' },
  ageTextBad: { color: theme.colors.error },
  actions: { flexDirection: 'row', gap: theme.spacing.sm },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: 10,
  },
  paidAction: { backgroundColor: theme.colors.successSoft },
  remindAction: { backgroundColor: theme.colors.successSoft },
  paidText: { color: theme.colors.success, fontSize: theme.fontSize.sm, fontWeight: '800' },
  remindText: { color: theme.colors.success, fontSize: theme.fontSize.sm, fontWeight: '800' },
  pressed: { opacity: 0.7 },
});
