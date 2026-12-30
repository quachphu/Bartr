import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { secureSessionStorage } from './secure-session-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error('Copy apps/mobile/.env.example to apps/mobile/.env.local and fill it in.');
}

/**
 * The only way the app reaches the backend: `supabase.rpc('feed_v1', ...)`.
 * The app never opens a table. See .claude/rules/mobile.md.
 */
export const supabase = createClient(url, publishableKey, {
  db: { schema: 'api' },
  auth: {
    // The browser version is only for quick checks, so it uses the browser's own storage.
    ...(Platform.OS === 'web' ? {} : { storage: secureSessionStorage }),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh the session only while the student is using the app.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
