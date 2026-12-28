// Supabase Auth client (migrated from Clerk — no custom domain needed
// for Play Store production). Session persists in AsyncStorage bundled
// with the official React Native setup; tokens auto-refresh while the
// app is foregrounded (AppState hook below).
import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_KEY. Add them to mobile/.env.local (and eas.json env for builds).'
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

// Refresh tokens only while foregrounded (official RN pattern) —
// prevents background refresh storms and keeps offline boots instant.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

// Google OAuth return goes to garagekhata://auth/callback (scheme in app.json).
export const OAUTH_REDIRECT_URL = 'garagekhata://auth/callback';
