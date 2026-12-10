import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNetInfo } from '@react-native-community/netinfo';
import { router } from 'expo-router';
import { pingBackend } from '../api/client';
import { theme } from '../theme';

const PING_INTERVAL_MS = 30000;

// Circular backend-connection indicator shown left of the settings gear:
//   green check  = backend reachable
//   amber loop   = trying to connect (ping in flight)
//   red cross    = backend unreachable
//   grey cloud   = this device is offline
// Tapping it opens Settings (sync status + server details).
export default function ConnectionStatusButton() {
  const net = useNetInfo();
  const [backend, setBackend] = useState('checking'); // checking|connected|error

  useEffect(() => {
    // Offline rendering is derived from `net` directly; nothing to ping.
    if (net.isConnected !== true) return undefined;

    let alive = true;
    let pinging = false;

    async function ping(showChecking) {
      if (pinging) return;
      pinging = true;
      if (showChecking) setBackend('checking');
      const ok = await pingBackend();
      pinging = false;
      if (alive) setBackend(ok ? 'connected' : 'error');
    }

    ping(true);
    const interval = setInterval(() => ping(false), PING_INTERVAL_MS);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') ping(true);
    });
    return () => {
      alive = false;
      clearInterval(interval);
      sub.remove();
    };
  }, [net.isConnected]);

  const offline = net.isConnected === false || backend === 'offline';

  let bg = theme.colors.warningSoft;
  let label = 'Checking backend connection';
  if (offline) {
    bg = theme.colors.tabInactive;
    label = 'Device is offline — changes save on this phone';
  } else if (backend === 'connected') {
    bg = theme.colors.success;
    label = 'Connected to backend';
  } else if (backend === 'error') {
    bg = theme.colors.error;
    label = 'Cannot connect to backend — tap for details';
  }

  return (
    <Pressable
      onPress={() => router.push('/settings')}
      hitSlop={8}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.circle, { backgroundColor: bg }, pressed && styles.pressed]}
    >
      {offline ? (
        <Ionicons name="cloud-offline" size={18} color="#FFFFFF" />
      ) : backend === 'connected' ? (
        <Ionicons name="checkmark" size={21} color="#FFFFFF" />
      ) : backend === 'error' ? (
        <Ionicons name="close" size={19} color="#FFFFFF" />
      ) : (
        <ActivityIndicator size="small" color={theme.colors.warning} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
});
