import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import {
  deleteService,
  isStoreLoaded,
  updateService,
  useLocalState,
} from '../../../data/localStore';
import { getServiceById } from '../../../data/selectors';
import AppButton from '../../../components/AppButton';
import BsDatePicker from '../../../components/BsDatePicker';
import DetailHeader from '../../../components/DetailHeader';
import PaymentModeSwitch from '../../../components/PaymentModeSwitch';
import TextField from '../../../components/TextField';
import FormScrollView from '../../../components/FormScrollView';
import { ErrorBanner, ErrorState, LoadingState } from '../../../components/StateViews';
import { theme } from '../../../theme';
import { formatNPR } from '../../../utils/format';
import { adToBs, bsToAd, toAdDateString } from '../../../utils/nepaliDate';

const PART_PRESETS = [
  'Engine oil',
  'Brake pad set',
  'Air filter',
  'Spark plug',
  'Chain lube',
  'Tube',
  'Mirror',
  'Clutch cable',
  'Headlight bulb',
];

function SectionCard({ icon, title, children }) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={18} color={theme.colors.primary} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function EditServiceScreen() {
  const { id, recordId } = useLocalSearchParams();
  const vehicleId = typeof id === 'string' ? id : '';
  const recId = typeof recordId === 'string' ? recordId : '';
  const state = useLocalState();
  const record = getServiceById(state, recId);

  if (!isStoreLoaded())
    return (
      <View style={styles.wrapper}>
        <DetailHeader title="Edit service" />
        <LoadingState message="Loading record…" />
      </View>
    );
  if (!record)
    return (
      <View style={styles.wrapper}>
        <DetailHeader title="Edit service" />
        <ErrorState message="This record was not found on this phone." />
      </View>
    );

  return (
    <EditServiceForm
      key={record.clientId || record._id}
      vehicleId={vehicleId}
      recordId={record.clientId || record._id}
      record={record}
    />
  );
}

function EditServiceForm({ vehicleId, recordId, record }) {
  const existingTotal =
    record.totalAmount ??
    record.totalCost ??
    (record.partsUsed || []).reduce(
      (s, p) => s + (Number(p.quantity) || 0) * (Number(p.unitPrice) || 0),
      0
    ) + (Number(record.labourCharge) || 0);
  const existingPaid = Number(record.amountPaid) || 0;

  const [bsDate, setBsDate] = useState(() => adToBs(new Date(record.serviceDate)));
  const [odometerKm, setOdometerKm] = useState(record.odometerKm != null ? String(record.odometerKm) : '');
  const [selectedParts, setSelectedParts] = useState(() =>
    (record.partsUsed || []).map((p) => p.name).filter(Boolean)
  );
  const [partName, setPartName] = useState('');
  const [totalAmount, setTotalAmount] = useState(existingTotal ? String(existingTotal) : '');
  const [paymentMode, setPaymentMode] = useState(
    existingTotal > 0 && existingPaid >= existingTotal ? 'paid' : 'credit'
  );
  const [amountPaid, setAmountPaid] = useState(
    existingPaid > 0 && existingPaid < existingTotal ? String(existingPaid) : ''
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const total = Number(totalAmount) || 0;

  function togglePreset(name) {
    setSelectedParts((prev) =>
      prev.some((p) => p.toLowerCase() === name.toLowerCase())
        ? prev.filter((p) => p.toLowerCase() !== name.toLowerCase())
        : [...prev, name]
    );
  }
  function addCustomPart() {
    const name = partName.trim();
    if (!name) return;
    setSelectedParts((prev) =>
      prev.some((p) => p.toLowerCase() === name.toLowerCase()) ? prev : [...prev, name]
    );
    setPartName('');
  }
  function removePart(name) {
    setSelectedParts((prev) => prev.filter((p) => p !== name));
  }

  async function onSubmit() {
    setError('');
    if (!(total > 0)) return setError('Enter the total amount.');
    if (paymentMode === 'credit' && amountPaid.trim() && Number(amountPaid) > total) {
      return setError('Amount received cannot be more than the total amount.');
    }
    setSaving(true);
    try {
      await updateService(vehicleId, recordId, {
        serviceDate: toAdDateString(bsToAd(bsDate.year, bsDate.month, bsDate.day)),
        odometerKm: odometerKm.trim() ? Number(odometerKm) : undefined,
        partsUsed: selectedParts.map((name) => ({ name, quantity: 1, unitPrice: 0 })),
        labourCharge: 0,
        totalAmount: total,
        status: paymentMode === 'paid' ? 'completed' : 'in-progress',
        amountPaid: paymentMode === 'paid' ? total : Number(amountPaid) || 0,
      });
      router.back();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert('Delete this record?', 'This service bill will be removed permanently.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteService(vehicleId, recordId);
            router.back();
          } catch (e) {
            setError(e.message);
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.wrapper}>
      <DetailHeader title="Edit service" />
      <FormScrollView contentContainerStyle={styles.container}>
        <ErrorBanner message={error} />

        <SectionCard icon="calendar" title="Visit">
          <Text style={styles.label}>Service date (नेपाली मिति)</Text>
          <BsDatePicker value={bsDate} onChange={setBsDate} />
          <TextField
            label="Odometer (km)"
            hint="Optional — current reading"
            value={odometerKm}
            onChangeText={setOdometerKm}
            keyboardType="number-pad"
            placeholder="e.g. 15230"
            inputStyle={styles.lastFieldInput}
          />
        </SectionCard>

        <SectionCard icon="construct" title="Work done">
          <Text style={styles.label}>Quick-add a part</Text>
          <View style={styles.partPresets}>
            {PART_PRESETS.map((name) => {
              const selected = selectedParts.some((p) => p.toLowerCase() === name.toLowerCase());
              return (
                <Pressable
                  key={name}
                  onPress={() => togglePreset(name)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [styles.partPreset, selected && styles.partPresetSelected, pressed && styles.pressed]}
                >
                  <Ionicons name={selected ? 'checkmark' : 'add'} size={15} color={selected ? '#FFFFFF' : theme.colors.primary} />
                  <Text style={[styles.partPresetText, selected && styles.partPresetTextSelected]}>{name}</Text>
                </Pressable>
              );
            })}
          </View>

          <TextField
            label="Add another part name"
            value={partName}
            onChangeText={setPartName}
            placeholder="e.g. New chain set, battery"
            onSubmitEditing={addCustomPart}
          />
          <Pressable onPress={addCustomPart} style={({ pressed }) => [styles.addPartBtn, pressed && styles.pressed]}>
            <Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.addPartLabel}>Add this part</Text>
          </Pressable>

          {selectedParts.length > 0 && (
            <View style={styles.selectedWrap}>
              {selectedParts.map((name) => (
                <Pressable
                  key={name}
                  onPress={() => removePart(name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${name}`}
                  style={({ pressed }) => [styles.selectedChip, pressed && styles.pressed]}
                >
                  <Text style={styles.selectedChipText}>{name}</Text>
                  <Ionicons name="close-circle" size={16} color={theme.colors.primary} />
                </Pressable>
              ))}
            </View>
          )}

          <TextField
            label="Total amount (Rs)"
            hint="One total for parts + work done."
            value={totalAmount}
            onChangeText={setTotalAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            inputStyle={styles.lastFieldInput}
          />
        </SectionCard>

        <SectionCard icon="cash" title="Payment">
          <Text style={styles.label}>Payment</Text>
          <PaymentModeSwitch value={paymentMode} onChange={setPaymentMode} />
          {paymentMode === 'credit' && (
            <TextField
              label="Amount received now (Rs)"
              hint="Optional — leave 0 if nothing received yet. The rest stays as pending due."
              value={amountPaid}
              onChangeText={setAmountPaid}
              keyboardType="decimal-pad"
              placeholder="0"
              inputStyle={styles.lastFieldInput}
            />
          )}
        </SectionCard>

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{formatNPR(total)}</Text>
        </View>

        <AppButton title="Save changes" onPress={onSubmit} loading={saving} />

        <Pressable
          onPress={confirmDelete}
          style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
          <Text style={styles.deleteLabel}>Delete this record</Text>
        </Pressable>
      </FormScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  container: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl, backgroundColor: theme.colors.background },

  sectionCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  label: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text, marginBottom: theme.spacing.sm },
  lastFieldInput: { marginBottom: 0 },

  partPresets: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  partPreset: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  partPresetSelected: { backgroundColor: theme.colors.primary },
  partPresetText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },
  partPresetTextSelected: { color: '#FFFFFF' },
  pressed: { opacity: 0.8 },

  addPartBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: theme.spacing.xs, marginBottom: theme.spacing.md },
  addPartLabel: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.primary },
  selectedWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primarySoft,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  selectedChipText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },

  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },
  totalLabel: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text },
  totalValue: { fontSize: theme.fontSize.xl, fontWeight: '800', color: theme.colors.primary },

  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    minHeight: 50,
    borderWidth: 1,
    borderColor: theme.colors.error,
    borderRadius: theme.radius,
    marginTop: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  deleteLabel: { color: theme.colors.error, fontSize: theme.fontSize.md, fontWeight: '800' },
});
