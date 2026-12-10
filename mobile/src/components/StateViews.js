import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';
import AppButton from './AppButton';

export function LoadingState({ message = 'Loading…' }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.muted}>{message}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <View style={styles.center}>
      <Text style={styles.error}>{message}</Text>
      {!!onRetry && (
        <AppButton title="Try again" onPress={onRetry} variant="secondary" style={styles.retry} />
      )}
    </View>
  );
}

export function EmptyState({ message }) {
  return (
    <View style={styles.center}>
      <Text style={styles.muted}>{message}</Text>
    </View>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <View style={styles.banner}>
      <Text style={styles.error}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  muted: { color: theme.colors.textMuted, fontSize: theme.fontSize.md, textAlign: 'center', marginTop: theme.spacing.sm },
  error: { color: theme.colors.error, fontSize: theme.fontSize.md, textAlign: 'center' },
  retry: { marginTop: theme.spacing.md, minWidth: 160 },
  banner: {
    backgroundColor: theme.colors.errorBackground,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
});
