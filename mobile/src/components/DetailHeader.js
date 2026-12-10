import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import ConnectionStatusButton from './ConnectionStatusButton';
import { theme } from '../theme';

export default function DetailHeader({ title }) {
  return (
    <View style={styles.bar}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
        <Ionicons name="chevron-back" size={24} color={theme.colors.primary} />
        <Text style={styles.backLabel}>Back</Text>
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.rightBox}>
        <ConnectionStatusButton />
        <Pressable
          onPress={() => router.push('/settings')}
          hitSlop={10}
          accessibilityLabel="Settings"
        >
          <Ionicons name="settings-outline" size={24} color={theme.colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingTop: 52,
    paddingBottom: 12,
    paddingHorizontal: theme.spacing.md,
  },
  back: { flexDirection: 'row', alignItems: 'center', minWidth: 86 },
  backLabel: { color: theme.colors.primary, fontSize: theme.fontSize.md, fontWeight: '700' },
  title: { flex: 1, textAlign: 'center', color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '800' },
  spacer: { minWidth: 86 },
  gear: { minWidth: 86, alignItems: 'flex-end', paddingRight: 2 },
  rightBox: { minWidth: 86, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 },
});
