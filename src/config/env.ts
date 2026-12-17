import { validateEnv, type AppEnv } from "./env-validation";
export { validateEnv };
export type { AppEnv };

export function loadEnv(): AppEnv {
  const runtimeEnv = import.meta.env ?? {};
  const result = validateEnv({
    VITE_SUPABASE_URL: runtimeEnv.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: runtimeEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_SUPABASE_ANON_KEY: runtimeEnv.VITE_SUPABASE_ANON_KEY,
    VITE_APP_ENV: runtimeEnv.VITE_APP_ENV,
    VITE_SUPABASE_SERVICE_ROLE_KEY: runtimeEnv.VITE_SUPABASE_SERVICE_ROLE_KEY,
  });
  if (!result.ok) {
    throw new Error(`Postloom environment is invalid:\n${result.problems.join("\n")}`);
  }
  return result.env;
}
