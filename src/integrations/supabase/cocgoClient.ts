import { createClient } from '@supabase/supabase-js';
import { brokeredPreviewStorage } from './previewAuthStorage';

/**
 * cocgo (/go) has its OWN Supabase auth session, separate from the coceg admin app.
 *
 * Both apps live on the same origin (coceg.net), so with one shared client a courier login
 * (or a courier sign-out) at /go overwrote / wiped the admin's session in localStorage.
 * A distinct `storageKey` keeps the two sessions side by side: the admin stays signed in to coc
 * while a courier account is signed in to /go.
 *
 * Only code that runs inside the /go portal (src/pages/cocgo, src/lib/cocgo/goApi.ts) may use this.
 * Shared admin components (Cocgo*Panel in Orders, handovers…) keep the main `supabase` client.
 */
export const COCGO_AUTH_STORAGE_KEY = 'sb-cocgo-auth';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const cocgoSupabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storageKey: COCGO_AUTH_STORAGE_KEY,
    // localStorage outside Lovable preview hosts (same helper as the main client; it is key-agnostic)
    storage: brokeredPreviewStorage(),
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
