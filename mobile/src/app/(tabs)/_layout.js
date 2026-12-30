import { useContext } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import ConnectionStatusButton from '../../components/ConnectionStatusButton';
import { useLocalState } from '../../data/localStore';
import { dashboardStats } from '../../data/selectors';
import { theme } from '../../theme';

function tabIcon(name) {
  return function TabIcon({ color, size }) {
    return <Ionicons name={name} size={size || 24} color={color} />;
  };
}

function HeaderGear() {
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      hitSlop={10}
      style={styles.gearBtn}
      accessibilityLabel="Settings"
    >
      <Ionicons name="settings-outline" size={24} color={theme.colors.text} />
    </Pressable>
  );
}

export default function TabLayout() {
  // Android system nav bar: ~48dp with 3-button nav, a small pill with
  // gesture nav, 0 without. A fixed height/paddingBottom lets the system
  // bar draw over the tab buttons; React Navigation only auto-adds the
  // inset when height is unset (store-pos pattern), so add it manually.
  // Read the context directly (null-safe) instead of useSafeAreaInsets(),
  // which throws when no provider value is present yet.
  const insets = useContext(SafeAreaInsetsContext);
  const bottomPad = Math.max(insets?.bottom ?? 0, 8);
  const state = useLocalState();
  const pendingCount = dashboardStats(state).pendingCount;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerTitleStyle: { fontWeight: '800', fontSize: 18 },
        headerShadowVisible: false,
        headerRight: () => (
          <View style={styles.headerRight}>
            <ConnectionStatusButton />
            <HeaderGear />
          </View>
        ),
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.tabInactive,
        tabBarStyle: [styles.tabBar, { height: 58 + bottomPad, paddingBottom: bottomPad }],
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: tabIcon('home') }}
      />
      <Tabs.Screen
        name="vehicles"
        options={{ title: 'Vehicles', tabBarIcon: tabIcon('search') }}
      />
      <Tabs.Screen
        name="register-vehicle"
        options={{
          title: 'Register',
          tabBarIcon: () => (
            <View style={styles.registerIcon}>
              <Ionicons name="add" size={24} color="#FFFFFF" />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{ title: 'Reports', tabBarIcon: tabIcon('bar-chart') }}
      />
      <Tabs.Screen
        name="dues"
        options={{
          title: 'Dues',
          tabBarIcon: tabIcon('wallet'),
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarBadgeStyle: styles.badge,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  // Height/paddingBottom come from useSafeAreaInsets in TabLayout
  // (58 + bottomPad tall, so the icon/label area stays 58dp as before).
  tabBar: {
    backgroundColor: theme.colors.surface,
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    paddingTop: 4,
    elevation: 6,
  },
  tabLabel: { fontSize: 12, fontWeight: '600' },
  gearBtn: { paddingHorizontal: theme.spacing.md },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  registerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    backgroundColor: theme.colors.error,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
