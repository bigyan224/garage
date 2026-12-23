import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { createVehicleRegistration, useLocalState } from '../../data/localStore';
import { isNepalMobile, normalizeNepalPhone } from '../../utils/phone';
import { normalizePlate } from '../../utils/normalizePlate';
import AppButton from '../../components/AppButton';
import NepaliPlate from '../../components/NepaliPlate';
import TextField from '../../components/TextField';
import { ErrorBanner } from '../../components/StateViews';
import { theme } from '../../theme';

const TYPES = [
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'scooter', label: 'Scooter' },
];

const MAKES = ['Honda', 'Bajaj', 'Yamaha', 'TVS', 'Suzuki', 'Hero'];
const PLATE_EXAMPLES = ['Ba 54 Pa 1234', 'BAGMATI A AA 1234'];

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

export default function RegisterVehicleScreen() {
  const state = useLocalState();
  const { plate } = useLocalSearchParams();
  const [registrationNumber, setRegistrationNumber] = useState(
    typeof plate === 'string' ? plate : ''
  );
  const [type, setType] = useState('motorcycle');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [year, setYear] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function onSubmit() {
    setError('');
    if (!registrationNumber.trim()) return setError('Number plate is required.');
    if (customerName.trim().length < 2) return setError('Customer name is required.');
    if (!isNepalMobile(phone)) {
      return setError('Enter a valid Nepal mobile number: exactly 10 digits starting with 96, 97, or 98 (with or without +977).');
    }

    const normalizedPlate = normalizePlate(registrationNumber);
    if (!normalizedPlate) {
      return setError('That number plate does not look valid. Check the letters and numbers.');
    }
    const duplicateVehicle = state.vehicles.find(
      (v) => v.normalizedRegistration === normalizedPlate
    );
    if (duplicateVehicle) {
      return setError(
        `Vehicle ${duplicateVehicle.registrationNumber} is already registered in this garage. Open it from Vehicles instead of registering again.`
      );
    }

    setSaving(true);
    try {
      const vehicle = await createVehicleRegistration({
        registrationNumber: registrationNumber.trim(),
        type,
        make: make.trim(),
        model: model.trim(),
        color: color.trim(),
        year: year.trim() ? Number(year.trim()) : undefined,
        customer: {
          name: customerName.trim(),
          phone: phone.trim(),
          address: address.trim(),
        },
      });
      router.push({ pathname: '/vehicles/[id]', params: { id: vehicle.clientId || vehicle._id } });
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <ErrorBanner message={error} />

      <SectionCard icon="bicycle" title="Vehicle">
        <TextField
          label="Number plate"
          hint="Old or new format — नेपालीमा पनि लेख्न सकिन्छ"
          value={registrationNumber}
          onChangeText={setRegistrationNumber}
          placeholder="Ba 54 Pa 1234"
          autoCapitalize="characters"
          autoCorrect={false}
          inputStyle={styles.plateInput}
        />
        <View style={styles.exampleRow}>
          {PLATE_EXAMPLES.map((ex) => (
            <Pressable
              key={ex}
              onPress={() => setRegistrationNumber(ex)}
              style={({ pressed }) => [styles.exampleChip, pressed && styles.pressed]}
            >
              <Text style={styles.exampleText}>{ex}</Text>
            </Pressable>
          ))}
        </View>

        {!!registrationNumber.trim() && (
          <View style={styles.platePreview}>
            <NepaliPlate text={registrationNumber.trim()} size="md" />
          </View>
        )}

        <Text style={styles.label}>Vehicle type</Text>
        <View style={styles.segmented}>
          {TYPES.map((t) => {
            const selected = type === t.value;
            return (
              <Pressable
                key={t.value}
                onPress={() => setType(t.value)}
                style={[styles.segment, selected && styles.segmentSelected]}
              >
                <Text style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Make (company)</Text>
        <View style={styles.chips}>
          {MAKES.map((m) => {
            const selected = make === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMake(selected ? '' : m)}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{m}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextField
          label="Model (optional)"
          value={model}
          onChangeText={setModel}
          placeholder="e.g. XR 150, Pulsar 150, Activa 6G"
        />
        <View style={styles.row}>
          <View style={styles.half}>
            <TextField label="Color (optional)" value={color} onChangeText={setColor} placeholder="Red" />
          </View>
          <View style={styles.half}>
            <TextField
              label="Year (optional)"
              value={year}
              onChangeText={setYear}
              keyboardType="number-pad"
              placeholder="2021"
            />
          </View>
        </View>
      </SectionCard>

      <SectionCard icon="person" title="Customer">
        <TextField label="Customer name" value={customerName} onChangeText={setCustomerName} placeholder="Full name" />
        <TextField
          label="Mobile number"
          hint="96/97/98 + 8 digits — if this customer already exists, their record is reused."
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="98XXXXXXXX"
        />
        <TextField label="Address (optional)" value={address} onChangeText={setAddress} placeholder="e.g. Pokhara, Lakeside" inputStyle={styles.lastField} />
      </SectionCard>

      <AppButton title="Register vehicle" onPress={onSubmit} loading={saving} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  plateInput: { fontSize: 20, fontWeight: '800', letterSpacing: 0.5 },
  lastField: { marginBottom: 0 },
  exampleRow: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: -theme.spacing.sm, marginBottom: theme.spacing.md },
  exampleChip: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  exampleText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },
  platePreview: { alignItems: 'center', marginBottom: theme.spacing.md },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  chip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.textMuted },
  chipTextSelected: { color: '#FFFFFF' },
  row: { flexDirection: 'row', gap: theme.spacing.sm },
  half: { flex: 1 },
  pressed: { opacity: 0.8 },
});
