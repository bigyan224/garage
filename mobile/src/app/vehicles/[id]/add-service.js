import { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { createService } from '../../../data/localStore';
import AppButton from '../../../components/AppButton';
import BsDatePicker from '../../../components/BsDatePicker';
import DetailHeader from '../../../components/DetailHeader';
import PaymentModeSwitch from '../../../components/PaymentModeSwitch';
import TextField from '../../../components/TextField';
import FormScrollView from '../../../components/FormScrollView';
import { ErrorBanner } from '../../../components/StateViews';
import { theme } from '../../../theme';
import { formatNPR } from '../../../utils/format';
import { bsToAd, toAdDateString, todayBs } from '../../../utils/nepaliDate';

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

export default function AddServiceScreen() {
  const insets = useContext(SafeAreaInsetsContext);
  const bottomInset = insets?.bottom ?? 0;
  const { id } = useLocalSearchParams();
  const vehicleId = typeof id === 'string' ? id : '';

  const [bsDate, setBsDate] = useState(() => todayBs());
  const [odometerKm, setOdometerKm] = useState('');
  const [selectedParts, setSelectedParts] = useState([]);
  const [partName, setPartName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('paid');
  const [amountPaid, setAmountPaid] = useState('');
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
      await createService(vehicleId, {
        serviceDate: toAdDateString(bsToAd(bsDate.year, bsDate.month, bsDate.day)),
        odometerKm: odometerKm.trim() ? Number(odometerKm) : undefined,
        // Name-only parts record what was done/changed; the single
        // total amount is the bill total (no per-part qty/price).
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

  return (
    <View style={styles.wrapper}>
      <DetailHeader title="Add service" />
      <FormScrollView contentContainerStyle={[styles.container, { paddingBottom: bottomInset + theme.spacing.xl }]}>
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

        <AppButton title="Save service" onPress={onSubmit} loading={saving} />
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
  totalLabel: { fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.text },
  totalValue: { fontSize: theme.fontSize.xl, fontWeight: '800', color: theme.colors.primary },
});
