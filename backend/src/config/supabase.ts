import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.js';

export const supabaseAdmin: SupabaseClient | null = env.supabaseConfigured
  ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

export const supabaseAuthClient: SupabaseClient | null = env.supabaseConfigured
  ? createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;
