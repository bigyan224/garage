import { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { createSale } from '../data/localStore';
import AppButton from '../components/AppButton';
import DetailHeader from '../components/DetailHeader';
import PaymentModeSwitch from '../components/PaymentModeSwitch';
import TextField from '../components/TextField';
import FormScrollView from '../components/FormScrollView';
import { ErrorBanner } from '../components/StateViews';
import { theme } from '../theme';
import { formatNPR } from '../utils/format';

// Counter-sale / consumable items sold over the counter in a normal
// bike garage (NOT service-part names). Tap to fill the Item field.
const SALE_PRESETS = ['Bike wash', 'Engine oil', 'Helmet', 'Tube', 'Mirror'];

export default function QuickSaleScreen() {
  const insets = useContext(SafeAreaInsetsContext);
  const bottomInset = insets?.bottom ?? 0;
  const [itemName, setItemName] = useState('');
  const [amount, setAmount] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMode, setPaymentMode] = useState('paid');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const total = Number(amount) || 0;

  async function onSubmit() {
    setError('');
    if (!(Number(amount) > 0)) return setError('Enter the sale amount.');
    if (paymentMode === 'credit' && amountPaid.trim() && Number(amountPaid) > total) {
      return setError('Amount received cannot be more than the sale amount.');
    }
    setSaving(true);
    try {
      await createSale({
        // Item name is optional — many counter sales are recorded by amount only.
        itemName: itemName.trim(),
        quantity: 1,
        unitPrice: Number(amount),
        amountPaid:
          paymentMode === 'paid'
            ? undefined
            : amountPaid.trim()
              ? Number(amountPaid)
              : 0,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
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
      <DetailHeader title="Quick Sale" />
      <FormScrollView contentContainerStyle={[styles.container, { paddingBottom: bottomInset + theme.spacing.lg }]}>
        <ErrorBanner message={error} />
        <Text style={styles.label}>Quick add item</Text>
        <View style={styles.presetWrap}>
          {SALE_PRESETS.map((name) => {
            const selected = itemName.trim().toLowerCase() === name.toLowerCase();
            return (
              <Pressable
                key={name}
                onPress={() => setItemName(selected ? '' : name)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.presetChip, selected && styles.presetChipSelected, pressed && styles.pressed]}
              >
                <Ionicons
                  name={selected ? 'checkmark' : 'add'}
                  size={15}
                  color={selected ? '#FFFFFF' : theme.colors.primary}
                />
                <Text style={[styles.presetText, selected && styles.presetTextSelected]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextField
          label="Item (optional)"
          placeholder="Or type your own item name"
          value={itemName}
          onChangeText={setItemName}
        />
        <TextField
          label="Amount (Rs)"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        <Text style={styles.label}>Payment</Text>
        <PaymentModeSwitch value={paymentMode} onChange={setPaymentMode} />
        {paymentMode === 'credit' && (
          <TextField
            label="Amount received now (Rs)"
            hint="Optional — leave 0 if nothing received yet."
            value={amountPaid}
            onChangeText={setAmountPaid}
            keyboardType="decimal-pad"
            placeholder="0"
          />
        )}
        <TextField label="Customer name (optional)" value={customerName} onChangeText={setCustomerName} />
        <TextField
          label="Customer mobile (optional)"
          value={customerPhone}
          onChangeText={setCustomerPhone}
          keyboardType="phone-pad"
          placeholder="98XXXXXXXX"
        />
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{formatNPR(total)}</Text>
        </View>
        <AppButton title="Save sale" onPress={onSubmit} loading={saving} />
      </FormScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  container: { padding: theme.spacing.lg, backgroundColor: theme.colors.background },
  label: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text, marginBottom: theme.spacing.sm },
  presetWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  presetChipSelected: { backgroundColor: theme.colors.primary },
  presetText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },
  presetTextSelected: { color: '#FFFFFF' },
  pressed: { opacity: 0.8 },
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
