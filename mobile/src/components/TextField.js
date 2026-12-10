import { StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '../theme';

export default function TextField({ label, hint, error, inputStyle, ...inputProps }) {
  return (
    <View style={styles.wrap}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
      <TextInput
        placeholderTextColor={theme.colors.placeholder}
        style={[styles.input, inputProps.multiline && styles.multiline, inputStyle]}
        {...inputProps}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: theme.spacing.md },
  label: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text, marginBottom: 4 },
  hint: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginBottom: 6 },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.fontSize.lg,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
  },
  multiline: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
  error: { color: theme.colors.error, fontSize: theme.fontSize.sm, marginTop: 4 },
});
