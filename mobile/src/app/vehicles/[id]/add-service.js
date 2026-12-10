import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { createService } from '../../../data/localStore';
import AppButton from '../../../components/AppButton';
import BsDatePicker from '../../../components/BsDatePicker';
import DetailHeader from '../../../components/DetailHeader';
import TextField from '../../../components/TextField';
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
  const { id } = useLocalSearchParams();
  const vehicleId = typeof id === 'string' ? id : '';

  const [bsDate, setBsDate] = useState(() => todayBs());
  const [odometerKm, setOdometerKm] = useState('');
  const [labourCharge, setLabourCharge] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [status, setStatus] = useState('in-progress');
  const [parts, setParts] = useState([{ key: 1, name: '', quantity: '1', unitPrice: '' }]);
  const partKey = useRef(1);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function updatePart(key, field, value) {
    setParts((prev) => prev.map((p) => (p.key === key ? { ...p, [field]: value } : p)));
  }
  function addPart(name = '') {
    partKey.current += 1;
    setParts((prev) => [...prev, { key: partKey.current, name, quantity: '1', unitPrice: '' }]);
  }
  function removePart(key) {
    setParts((prev) => (prev.length <= 1 ? prev : prev.filter((p) => p.key !== key)));
  }

  const previewTotal =
    parts.reduce((sum, p) => sum + (Number(p.quantity) || 0) * (Number(p.unitPrice) || 0), 0) +
    (Number(labourCharge) || 0);

  async function onSubmit() {
    setError('');
    const cleanParts = parts
      .filter((p) => p.name.trim())
      .map((p) => ({
        name: p.name.trim(),
        quantity: Number(p.quantity) || 1,
        unitPrice: Number(p.unitPrice) || 0,
      }));

    setSaving(true);
    try {
      await createService(vehicleId, {
        serviceDate: toAdDateString(bsToAd(bsDate.year, bsDate.month, bsDate.day)),
        odometerKm: odometerKm.trim() ? Number(odometerKm) : undefined,
        partsUsed: cleanParts,
        labourCharge: Number(labourCharge) || 0,
        status,
        amountPaid: Number(amountPaid) || 0,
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
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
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

        <SectionCard icon="construct" title="Parts & labour">
          <Text style={styles.label}>Quick-add a part</Text>
          <View style={styles.partPresets}>
            {PART_PRESETS.map((name) => (
              <Pressable
                key={name}
                onPress={() => addPart(name)}
                style={({ pressed }) => [styles.partPreset, pressed && styles.pressed]}
              >
                <Ionicons name="add" size={15} color={theme.colors.primary} />
                <Text style={styles.partPresetText}>{name}</Text>
              </Pressable>
            ))}
          </View>

          {parts.map((p) => (
            <View key={p.key} style={styles.partBox}>
              <TextField
                label="Part name"
                value={p.name}
                onChangeText={(v) => updatePart(p.key, 'name', v)}
                placeholder="e.g. Engine oil, brake pad"
              />
              <View style={styles.partRow}>
                <View style={styles.partHalf}>
                  <TextField
                    label="Qty"
                    value={p.quantity}
                    onChangeText={(v) => updatePart(p.key, 'quantity', v)}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.partHalf}>
                  <TextField
                    label="Price each (Rs)"
                    value={p.unitPrice}
                    onChangeText={(v) => updatePart(p.key, 'unitPrice', v)}
                    keyboardType="decimal-pad"
                    placeholder="0"
                  />
                </View>
              </View>
              {parts.length > 1 && (
                <Pressable onPress={() => removePart(p.key)} style={styles.removeBtn}>
                  <Text style={styles.removeLabel}>Remove part</Text>
                </Pressable>
              )}
            </View>
          ))}

          <TextField
            label="Labour charge (Rs)"
            value={labourCharge}
            onChangeText={setLabourCharge}
            keyboardType="decimal-pad"
            placeholder="0"
            inputStyle={styles.lastFieldInput}
          />
        </SectionCard>

        <SectionCard icon="cash" title="Payment">
          <Text style={styles.label}>Service status</Text>
          <View style={styles.segmented}>
            {[
              { value: 'in-progress', label: 'In progress' },
              { value: 'completed', label: 'Completed' },
            ].map((s) => {
              const selected = status === s.value;
              return (
                <Pressable
                  key={s.value}
                  onPress={() => setStatus(s.value)}
                  style={[styles.segment, selected && styles.segmentSelected]}
                >
                  <Text style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>
                    {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextField
            label="Amount paid now (Rs)"
            hint="Leave 0 if not paid yet — the rest stays as pending due."
            value={amountPaid}
            onChangeText={setAmountPaid}
            keyboardType="decimal-pad"
            placeholder="0"
            inputStyle={styles.lastFieldInput}
          />
        </SectionCard>

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{formatNPR(previewTotal)}</Text>
        </View>

        <AppButton title="Save service" onPress={onSubmit} loading={saving} />
      </ScrollView>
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
  partPresetText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },
  pressed: { opacity: 0.8 },

  partBox: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.background,
  },
  partRow: { flexDirection: 'row', gap: theme.spacing.sm },
  partHalf: { flex: 1 },
  removeBtn: { alignSelf: 'flex-start', paddingVertical: theme.spacing.xs },
  removeLabel: { color: theme.colors.error, fontSize: theme.fontSize.sm, fontWeight: '700' },

  segmented: {
    flexDirection: 'row',
    backgroundColor: theme.colors.border,
    borderRadius: 999,
    padding: 3,
    marginBottom: theme.spacing.md,
  },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 999 },
  segmentSelected: { backgroundColor: theme.colors.surface },
  segmentLabel: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.textMuted },
  segmentLabelSelected: { color: theme.colors.primary },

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
