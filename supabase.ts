import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Service-role client for Edge Functions.
 * BYPASSES RLS — use only in trusted server-side code.
 * Never import this from frontend code, never return raw
 * service-role artifacts in responses.
 */
export function getServiceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}
