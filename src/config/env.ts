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

function required(name: string): string {
  const value = import.meta.env[name];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(
      `Missing required environment variable "${name}". See .env.example.`
    );
  }
  return value;
}

function assertNoServiceRoleKey(): void {
  const raw = JSON.stringify(import.meta.env);
  if (/service[_-]?role/i.test(raw)) {
    throw new Error(
      "A service-role key appears to be exposed to the frontend bundle. " +
        "Only the anon key may be used in browser code."
    );
  }
}

export function loadEnv(): AppEnv {
  assertNoServiceRoleKey();
  return {
    supabaseUrl: required("VITE_SUPABASE_URL"),
    supabaseAnonKey: required("VITE_SUPABASE_ANON_KEY"),
    appEnv: import.meta.env.PROD ? "production" : "development",
  };
}

export const env = loadEnv();
