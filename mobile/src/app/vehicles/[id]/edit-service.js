import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import TextField from '../../../components/TextField';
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
  const [bsDate, setBsDate] = useState(() => adToBs(new Date(record.serviceDate)));
  const [odometerKm, setOdometerKm] = useState(record.odometerKm != null ? String(record.odometerKm) : '');
  const [labourCharge, setLabourCharge] = useState(record.labourCharge ? String(record.labourCharge) : '');
  const [amountPaid, setAmountPaid] = useState(record.amountPaid ? String(record.amountPaid) : '');
  const [status, setStatus] = useState(record.status || 'in-progress');
  const [parts, setParts] = useState(() => {
    const rows = (record.partsUsed || []).map((p, i) => ({
      key: i + 1,
      name: p.name,
      quantity: String(p.quantity ?? 1),
      unitPrice: p.unitPrice ? String(p.unitPrice) : '',
    }));
    return rows.length ? rows : [{ key: 1, name: '', quantity: '1', unitPrice: '' }];
  });
  const partKey = useRef(parts.length);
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
      await updateService(vehicleId, recordId, {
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
            label="Amount paid (Rs)"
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

        <AppButton title="Save changes" onPress={onSubmit} loading={saving} />

        <Pressable
          onPress={confirmDelete}
          style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
          <Text style={styles.deleteLabel}>Delete this record</Text>
        </Pressable>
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
