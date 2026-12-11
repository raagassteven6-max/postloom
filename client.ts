import { createClient } from "@supabase/supabase-js";
import { env } from "@/config/env";

/**
 * Browser-safe Supabase client.
 * Uses ONLY the anon key. All privileged operations go through
 * Edge Functions holding server-side secrets.
 * Sessions persist via the default localStorage adapter so
 * authentication survives browser restarts.
 */
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
