import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { createSale } from '../data/localStore';
import AppButton from '../components/AppButton';
import DetailHeader from '../components/DetailHeader';
import TextField from '../components/TextField';
import { ErrorBanner } from '../components/StateViews';
import { theme } from '../theme';
import { formatNPR } from '../utils/format';

export default function QuickSaleScreen() {
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const total = (Number(quantity) || 0) * (Number(unitPrice) || 0);

  async function onSubmit() {
    setError('');
    if (!itemName.trim()) return setError('Item name is required.');
    if (!(Number(unitPrice) > 0)) return setError('Enter a valid price.');
    setSaving(true);
    try {
      await createSale({
        itemName: itemName.trim(),
        quantity: Number(quantity) || 1,
        unitPrice: Number(unitPrice),
        amountPaid: amountPaid.trim() ? Number(amountPaid) : undefined,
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
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={error} />
        <TextField
          label="Item"
          placeholder="e.g. Helmet, Engine oil, Mirror"
          value={itemName}
          onChangeText={setItemName}
        />
        <View style={styles.row}>
          <View style={styles.half}>
            <TextField
              label="Qty"
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.half}>
            <TextField
              label="Price each (Rs)"
              value={unitPrice}
              onChangeText={setUnitPrice}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          </View>
        </View>
        <TextField
          label="Amount received (Rs)"
          hint="Leave blank if full payment received today."
          value={amountPaid}
          onChangeText={setAmountPaid}
          keyboardType="decimal-pad"
          placeholder={total ? String(total) : '0'}
        />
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  container: { padding: theme.spacing.lg, backgroundColor: theme.colors.background },
  row: { flexDirection: 'row', gap: theme.spacing.sm },
  half: { flex: 1 },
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
