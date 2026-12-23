import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import AppButton from '../../../components/AppButton';
import DetailHeader from '../../../components/DetailHeader';
import NepaliPlate from '../../../components/NepaliPlate';
import TextField from '../../../components/TextField';
import { ErrorBanner, ErrorState, LoadingState } from '../../../components/StateViews';
import { isStoreLoaded, updateVehicleInfo, useLocalState } from '../../../data/localStore';
import { getVehicleById } from '../../../data/selectors';
import { theme } from '../../../theme';
import { isNepalMobile, normalizeNepalPhone } from '../../../utils/phone';
import { normalizePlate } from '../../../utils/normalizePlate';

const TYPES = [
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'scooter', label: 'Scooter' },
];
const MAKES = ['Honda', 'Bajaj', 'Yamaha', 'TVS', 'Suzuki', 'Hero'];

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

export default function EditVehicleScreen() {
  const { id } = useLocalSearchParams();
  const vehicleId = typeof id === 'string' ? id : '';
  const state = useLocalState();
  const vehicle = getVehicleById(state, vehicleId);

  if (!isStoreLoaded()) {
    return (
      <View style={styles.wrapper}>
        <DetailHeader title="Edit vehicle" />
        <LoadingState message="Loading vehicle…" />
      </View>
    );
  }
  if (!vehicle) {
    return (
      <View style={styles.wrapper}>
        <DetailHeader title="Edit vehicle" />
        <ErrorState message="Vehicle not found on this phone." />
      </View>
    );
  }

  return <EditVehicleForm key={vehicle.clientId || vehicle._id} vehicleId={vehicleId} vehicle={vehicle} />;
}

function EditVehicleForm({ vehicleId, vehicle }) {
  const state = useLocalState();
  const customer = vehicle.customer || {};
  const [registrationNumber, setRegistrationNumber] = useState(vehicle.registrationNumber || '');
  const [type, setType] = useState(vehicle.type || 'motorcycle');
  const [make, setMake] = useState(vehicle.make || '');
  const [model, setModel] = useState(vehicle.model || '');
  const [color, setColor] = useState(vehicle.color || '');
  const [year, setYear] = useState(vehicle.year ? String(vehicle.year) : '');
  const [customerName, setCustomerName] = useState(customer.name || '');
  const [phone, setPhone] = useState(customer.phone || '');
  const [address, setAddress] = useState(customer.address || '');
  const [notes, setNotes] = useState(customer.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function onSubmit() {
    setError('');
    const plate = registrationNumber.trim();
    if (!plate) return setError('Number plate is required.');
    if (!normalizePlate(plate)) {
      return setError('That number plate does not look valid. Check the letters and numbers.');
    }
    if (customerName.trim().length < 2) return setError('Customer name is required.');
    if (!isNepalMobile(phone)) {
      return setError(
        'Enter a valid Nepal mobile number: exactly 10 digits starting with 96, 97, or 98 (with or without +977).'
      );
    }

    const normalizedPlate = normalizePlate(plate);
    const duplicateVehicle = state.vehicles.find(
      (v) => v._id !== vehicle._id && v.normalizedRegistration === normalizedPlate
    );
    const customerId =
      typeof vehicle.customer === 'object' && vehicle.customer !== null
        ? vehicle.customer._id
        : vehicle.customer;
    const normalizedPhone = normalizeNepalPhone(phone);
    const duplicateCustomer = state.customers.find(
      (c) => c._id !== customerId && normalizeNepalPhone(c.phone) === normalizedPhone
    );
    if (duplicateCustomer) {
      return setError(
        `Phone already belongs to ${duplicateCustomer.name} in this garage. Use that customer record instead.`
      );
    }
    if (duplicateVehicle) {
      return setError(
        `Vehicle ${duplicateVehicle.registrationNumber} is already registered in this garage.`
      );
    }
    const yearValue = year.trim() ? Number(year.trim()) : undefined;
    if (yearValue !== undefined && (!Number.isInteger(yearValue) || yearValue < 1950 || yearValue > 2100)) {
      return setError('Enter a valid vehicle year.');
    }

    setSaving(true);
    try {
      await updateVehicleInfo(vehicleId, {
        registrationNumber: plate,
        type,
        make: make.trim(),
        model: model.trim(),
        color: color.trim(),
        year: yearValue,
        name: customerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        notes: notes.trim(),
      });
      router.back();
    } catch (e) {
      setError(e.message || 'Could not save changes');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.wrapper}>
      <DetailHeader title="Edit vehicle" />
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
                  <Text style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>{t.label}</Text>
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
          <TextField label="Model (optional)" value={model} onChangeText={setModel} placeholder="e.g. XR 150, Pulsar 150, Activa 6G" />
          <View style={styles.row}>
            <View style={styles.half}>
              <TextField label="Color (optional)" value={color} onChangeText={setColor} placeholder="Red" />
            </View>
            <View style={styles.half}>
              <TextField label="Year (optional)" value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="2021" inputStyle={styles.lastField} />
            </View>
          </View>
        </SectionCard>

        <SectionCard icon="person" title="Customer / owner">
          <TextField label="Customer name" value={customerName} onChangeText={setCustomerName} placeholder="Full name" />
          <TextField
            label="Mobile number"
            hint="96/97/98 + 8 digits, with or without +977."
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="98XXXXXXXX"
          />
          <TextField label="Address (optional)" value={address} onChangeText={setAddress} placeholder="e.g. Pokhara, Lakeside" />
          <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Anything useful about this customer" multiline inputStyle={styles.lastField} />
        </SectionCard>

        <AppButton title="Save changes" onPress={onSubmit} loading={saving} />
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
  plateInput: { fontSize: 20, fontWeight: '800', letterSpacing: 0.5 },
  lastField: { marginBottom: 0 },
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
});
