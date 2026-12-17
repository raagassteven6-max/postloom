import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "@/config/env";

const env = loadEnv();

/** Browser-safe client. Privileged operations belong in trusted Edge Functions. */
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
