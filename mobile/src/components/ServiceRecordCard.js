import { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { formatNPR } from '../utils/format';
import NepaliPlate from './NepaliPlate';
import { FormScrollContext } from './FormScrollView';

function StatusChip({ record }) {
  const completed = record.status === 'completed';
  return (
    <View style={[styles.chip, completed ? styles.chipGreen : styles.chipAmber]}>
      <Text style={[styles.chipText, completed ? styles.chipGreenText : styles.chipAmberText]}>
        {completed ? 'Completed' : 'In progress'}
      </Text>
    </View>
  );
}

export default function ServiceRecordCard({
  record,
  showVehicle = false,
  onMarkCompleted,
  onRecordPayment,
  onEdit,
}) {
  const formScroll = useContext(FormScrollContext);
  const bs = record.serviceDateBS;
  const parts = record.partsUsed || [];
  const due = record.dueAmount ?? Math.max((record.totalCost || 0) - (record.amountPaid || 0), 0);
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitPayment() {
    const amount = Number(payAmount);
    if (!amount || amount <= 0 || !onRecordPayment) return;
    setBusy(true);
    try {
      await onRecordPayment(record, (record.amountPaid || 0) + amount);
      setPayOpen(false);
      setPayAmount('');
    } catch {
      // profile screen refetches; keep input so the user can retry
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      {!!showVehicle && record.vehicle?.registrationNumber && (
        <NepaliPlate text={record.vehicle.registrationNumber} size="sm" style={styles.vehiclePlate} />
      )}
      <View style={styles.header}>
        <Text style={styles.date}>{bs ? bs.bsString : '—'}</Text>
        <Text style={styles.total}>{formatNPR(record.totalCost)}</Text>
      </View>
      <View style={styles.subRow}>
        {!!bs && <Text style={styles.adDate}>{bs.adString}</Text>}
        <View style={styles.subRowRight}>
          <StatusChip record={record} />
        </View>
      </View>

      {typeof record.odometerKm === 'number' && (
        <Text style={styles.line}>Odometer: {record.odometerKm.toLocaleString('en-IN')} km</Text>
      )}
      {!!record.customerComplaint && (
        <Text style={styles.line}>Complaint: {record.customerComplaint}</Text>
      )}
      {!!record.workPerformed && <Text style={styles.line}>Work: {record.workPerformed}</Text>}

      {parts.map((p, i) => (
        <View key={i} style={styles.partRow}>
          <Text style={styles.partName}>
            {p.name}
            {Number(p.quantity) > 1 ? ` × ${p.quantity}` : ''}
          </Text>
          {Number(p.quantity) * Number(p.unitPrice) > 0 && (
            <Text style={styles.partPrice}>{formatNPR(p.quantity * p.unitPrice)}</Text>
          )}
        </View>
      ))}
      {!!record.labourCharge && (
        <View style={styles.partRow}>
          <Text style={styles.partName}>Labour</Text>
          <Text style={styles.partPrice}>{formatNPR(record.labourCharge)}</Text>
        </View>
      )}

      <View style={styles.paymentRow}>
        <Text style={styles.paymentText}>
          Paid: <Text style={styles.paymentPaid}>{formatNPR(record.amountPaid || 0)}</Text>
          {due > 0 ? (
            <>
              {'  ·  '}Due: <Text style={styles.paymentDue}>{formatNPR(due)}</Text>
            </>
          ) : (
            <Text style={styles.paymentPaid}>  ·  Fully paid</Text>
          )}
        </Text>
      </View>

      {!!(onMarkCompleted || onRecordPayment || onEdit) && (
        <View style={styles.actionsColumn}>
          {(onMarkCompleted || onRecordPayment) && (
            <View style={styles.actions}>
          {record.status !== 'completed' && !!onMarkCompleted && (
            <Pressable
              disabled={busy}
              onPress={async () => {
                try {
                  await onMarkCompleted(record);
                } catch {
                  // profile screen refetches on failure
                }
              }}
              style={styles.actionBtn}
            >
              <Text style={styles.actionLabel}>Mark completed</Text>
            </Pressable>
          )}
          {due > 0 && !!onRecordPayment && (
            <Pressable
              disabled={busy}
              onPress={() => setPayOpen((v) => !v)}
              style={[styles.actionBtn, styles.actionBtnPrimary]}
            >
              <Text style={[styles.actionLabel, styles.actionLabelLight]}>Record payment</Text>
            </Pressable>
          )}
            </View>
          )}
          {!!onEdit && (
            <Pressable
              onPress={() => onEdit(record)}
              style={({ pressed }) => [styles.editBtnFull, pressed && styles.pressed]}
            >
              <Ionicons name="create-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.editBtnText}>Edit this record</Text>
            </Pressable>
          )}
        </View>
      )}

      {payOpen && (
        <View style={styles.payBox}>
          <TextInput
            value={payAmount}
            onChangeText={setPayAmount}
            onFocus={formScroll?.onFieldFocus}
            onBlur={formScroll?.onFieldBlur}
            keyboardType="decimal-pad"
            placeholder={`Amount received (Rs) — due ${formatNPR(due)}`}
            placeholderTextColor={theme.colors.placeholder}
            style={styles.payInput}
          />
          <Pressable
            disabled={busy || !Number(payAmount)}
            onPress={submitPayment}
            style={[styles.actionBtn, styles.actionBtnPrimary, styles.paySave]}
          >
            <Text style={[styles.actionLabel, styles.actionLabelLight]}>
              {busy ? 'Saving…' : 'Save payment'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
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
  vehiclePlate: { marginBottom: theme.spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  date: { fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.text },
  total: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  subRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: theme.spacing.sm },
  subRowRight: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  actionsColumn: { gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  editBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.primarySoft,
  },
  editBtnText: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.primary },
  pressed: { opacity: 0.8 },
  adDate: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  chipGreen: { backgroundColor: theme.colors.successSoft },
  chipAmber: { backgroundColor: theme.colors.warningSoft },
  chipText: { fontSize: 12, fontWeight: '800' },
  chipGreenText: { color: theme.colors.success },
  chipAmberText: { color: theme.colors.warning },
  line: { fontSize: theme.fontSize.md, color: theme.colors.text, marginTop: 2 },
  partRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  partName: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, flex: 1 },
  partPrice: { fontSize: theme.fontSize.md, color: theme.colors.text },
  paymentRow: { borderTopWidth: 1, borderTopColor: theme.colors.border, marginTop: theme.spacing.sm, paddingTop: theme.spacing.sm },
  paymentText: { fontSize: theme.fontSize.md, color: theme.colors.textMuted },
  paymentPaid: { color: theme.colors.success, fontWeight: '800' },
  paymentDue: { color: theme.colors.error, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  actionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
  },
  actionBtnPrimary: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  actionLabel: { color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '800' },
  actionLabelLight: { color: '#FFFFFF' },
  payBox: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.sm, alignItems: 'center' },
  payInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: theme.fontSize.md,
    color: theme.colors.text,
    backgroundColor: theme.colors.background,
  },
  paySave: { flex: 0, paddingHorizontal: theme.spacing.md },
});
