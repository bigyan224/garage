import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import BsDatePicker from '../components/BsDatePicker';
import { createExpense } from '../data/localStore';
import { bsToAd, toAdDateString, todayBs } from '../utils/nepaliDate';
import AppButton from '../components/AppButton';
import DetailHeader from '../components/DetailHeader';
import TextField from '../components/TextField';
import FormScrollView from '../components/FormScrollView';
import { ErrorBanner } from '../components/StateViews';
import { theme } from '../theme';

const CATEGORIES = ['Rent', 'Salary', 'Parts purchase', 'Fuel', 'Utilities', 'Other'];

export default function AddExpenseScreen() {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Other');
  const [amount, setAmount] = useState('');
  const [bsDate, setBsDate] = useState(() => todayBs());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function onSubmit() {
    setError('');
    if (!title.trim()) return setError('Expense title is required.');
    if (!(Number(amount) > 0)) return setError('Enter a valid amount.');
    setSaving(true);
    try {
      await createExpense({
        title: title.trim(),
        category,
        amount: Number(amount),
        date: toAdDateString(bsToAd(bsDate.year, bsDate.month, bsDate.day)),
        notes: notes.trim(),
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
      <DetailHeader title="Add Expense" />
      <FormScrollView contentContainerStyle={styles.container}>
        <ErrorBanner message={error} />
        <TextField
          label="Expense"
          placeholder="e.g. Workshop rent, Petrol for delivery"
          value={title}
          onChangeText={setTitle}
        />

        <Text style={styles.label}>Category</Text>
        <View style={styles.chips}>
          {CATEGORIES.map((c) => {
            const selected = category === c;
            return (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{c}</Text>
              </Pressable>
            );
          })}
        </View>

        <TextField
          label="Amount (Rs)"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
        />

        <Text style={styles.label}>Date (नेपाली मिति)</Text>
        <BsDatePicker value={bsDate} onChange={setBsDate} />

        <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />

        <AppButton title="Save expense" onPress={onSubmit} loading={saving} />
      </FormScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  container: { padding: theme.spacing.lg, backgroundColor: theme.colors.background },
  label: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text, marginBottom: theme.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  chip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.textMuted },
  chipTextSelected: { color: '#FFFFFF' },
  dateField: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  dateText: { fontSize: theme.fontSize.lg, color: theme.colors.text },
});
