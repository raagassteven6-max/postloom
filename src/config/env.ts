/**
 * Centralized frontend environment configuration.
 * Fails fast at startup if required variables are missing,
 * so misconfiguration is never silent.
 */

export interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  appEnv: "development" | "production";
}

function required(name: string, value: string | undefined): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(
      `Missing required environment variable "${name}". See .env.example.`
    );
  }
  return value;
}

function assertNoServiceRoleKey(): void {
  // Vite only exposes VITE_-prefixed variables to browser code. Check the
  // explicit dangerous variable name rather than relying on dynamic env access.
  if (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "A service-role key appears to be exposed to the frontend bundle. " +
        "Only the anon key may be used in browser code."
    );
  }
}

export function loadEnv(): AppEnv {
  assertNoServiceRoleKey();
  return {
    // Vite requires statically analyzable import.meta.env references.
    supabaseUrl: required("VITE_SUPABASE_URL", import.meta.env.VITE_SUPABASE_URL),
    supabaseAnonKey: required(
      "VITE_SUPABASE_ANON_KEY",
      import.meta.env.VITE_SUPABASE_ANON_KEY
    ),
    appEnv: import.meta.env.PROD ? "production" : "development",
  };
}

export const env = loadEnv();
