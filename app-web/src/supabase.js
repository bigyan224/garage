import { createClient } from '@supabase/supabase-js';

// Same Supabase project as mobile. Web uses the default localStorage
// session persistence; tokens auto-refresh in the background tab.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://afpswvjxenfjfmjilooy.supabase.co';
const key =
  import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_rlprFc-EFmCuuiks1IyKqg_QIYmjb8v';

export const supabase = createClient(url, key, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
});

// Google OAuth returns to this origin (add the deployed origins to
// Supabase Dashboard → Authentication → URL Configuration).
export const OAUTH_REDIRECT_URL = `${window.location.origin}/auth/callback`;

// After an OAuth return the URL carries ?code=… — exchange it
// explicitly (more reliable than relying solely on detectSessionInUrl
// when the PWA service worker intercepts the navigation).
export async function completeOAuthReturn() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  if (!code) return;
  try {
    await supabase.auth.exchangeCodeForSession(code);
  } catch {}
  // Clean the URL so a refresh doesn't replay the (now spent) code.
  params.delete('code');
  const clean = params.toString() ? `?${params}` : '';
  window.history.replaceState({}, '', window.location.pathname + clean + window.location.hash);
}
