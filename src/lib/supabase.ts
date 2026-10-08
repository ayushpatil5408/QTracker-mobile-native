import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Checks whether valid Supabase credentials have been configured.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      !supabaseUrl.includes('your-project') &&
      !supabaseAnonKey.includes('your-supabase-public-anon-key')
  );
}

// Fallback dummy credentials to allow safe client creation without runtime exceptions
// when environment variables are unpopulated in development/testing.
const effectiveUrl = isSupabaseConfigured()
  ? supabaseUrl
  : 'https://placeholder.supabase.co';
const effectiveKey = isSupabaseConfigured()
  ? supabaseAnonKey
  : 'placeholder-anon-key';

/**
 * Supabase client instance typed against the QTracker relational schema.
 * Operates with public browser authorization scope (Anon Key).
 */
export const supabase: SupabaseClient<Database> = createClient<Database>(
  effectiveUrl,
  effectiveKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
