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
