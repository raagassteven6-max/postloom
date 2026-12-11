/** Shared CORS headers. The app origin must be explicitly configured. */
const appOrigin = Deno.env.get("APP_ORIGIN");

if (!appOrigin) {
  throw new Error("APP_ORIGIN must be configured for this Edge Function.");
}

export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": appOrigin,
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};
