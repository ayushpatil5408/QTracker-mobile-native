import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

// Canonical fallback credentials for production deployments if environment variables
// were omitted or unconfigured during build.
const DEFAULT_SUPABASE_URL = 'https://wpoalhgnhtttvdhvtvme.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_lUDIZHi7C_6g-FNo7r31Sw_gDdmdCjv';

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabaseUrl =
  rawUrl && !rawUrl.includes('your-project') ? rawUrl : DEFAULT_SUPABASE_URL;
const supabaseAnonKey =
  rawAnonKey && !rawAnonKey.includes('your-supabase-public-anon-key')
    ? rawAnonKey
    : DEFAULT_SUPABASE_ANON_KEY;

/**
 * Checks whether valid Supabase credentials have been configured.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      !supabaseUrl.includes('your-project') &&
      !supabaseAnonKey.includes('your-supabase-public-anon-key') &&
      !supabaseUrl.includes('placeholder.supabase.co') &&
      !supabaseAnonKey.includes('placeholder-anon-key')
  );
}

/**
 * Supabase client instance typed against the QTracker relational schema.
 * Operates with public browser authorization scope (Anon Key).
 */
export const supabase: SupabaseClient<Database> = createClient<Database>(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
