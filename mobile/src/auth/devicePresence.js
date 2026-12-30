import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { sendHeartbeat } from '../api/client';

// Device presence for the admin panel: which phone this garage account
// is signed in on, when it last logged in, and whether the app is open
// right now (last ping < ~2 min ago while foregrounded). Pure JS +
// already-installed modules only, so it ships by OTA. Best-effort:
// every failure path stays silent (presence must never break the app).
const DEVICE_ID_KEY = 'gk_device_id';

let cachedDeviceId = null;
let sessionUserId = null;
let sessionStartedAt = null;

async function getDeviceId() {
  if (cachedDeviceId) return cachedDeviceId;
  try {
    let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      await AsyncStorage.setItem(DEVICE_ID_KEY, id);
    }
    cachedDeviceId = id;
    return id;
  } catch {
    return cachedDeviceId || 'unknown-device';
  }
}

// Called by the auth bridge whenever the signed-in user changes. A new
// user (sign-in / app relaunch with a restored session) starts a new
// presence session, which the backend records as the last login time.
export function noteSignedInUser(userId) {
  if (!userId) {
    sessionUserId = null;
    sessionStartedAt = null;
    return;
  }
  if (sessionUserId !== userId) {
    sessionUserId = userId;
    sessionStartedAt = new Date().toISOString();
  }
}

export async function pingPresence() {
  if (!sessionUserId) return;
  const deviceId = await getDeviceId();
  try {
    await sendHeartbeat({
      deviceId,
      deviceName: Constants.deviceName || '',
      platform: Platform.OS,
      osVersion: String(Platform.Version ?? ''),
      appVersion:
        Constants.nativeApplicationVersion || Constants.expoConfig?.version || '',
      sessionStartedAt,
    });
  } catch {
    // Offline / locked / server down: presence just goes stale.
  }
}
