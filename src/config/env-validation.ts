export interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  appEnv: "development" | "production";
}
type ValidationResult = { ok: true; env: AppEnv } | { ok: false; problems: string[] };

const ALLOWED_PUBLIC_ENV_NAMES = new Set([
  "VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_ANON_KEY", "VITE_APP_ENV",
]);

function publicKeyIsSafe(key: string): boolean {
  if (key.startsWith("sb_publishable_")) return key.length >= 20;
  if (key.startsWith("sb_secret_")) return false;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - payload.length % 4) % 4);
    const parsed = JSON.parse(atob(padded)) as { role?: unknown };
    return parsed.role === "anon";
  } catch { return false; }
}

export function validateEnv(raw: Record<string, string | undefined>): ValidationResult {
  const problems: string[] = [];
  for (const name of Object.keys(raw)) {
    if (name.startsWith("VITE_") && !ALLOWED_PUBLIC_ENV_NAMES.has(name)) {
      problems.push(`${name} is not an approved public environment variable.`);
    }
  }

  const urlValue = raw.VITE_SUPABASE_URL?.trim() ?? "";
  const appEnv = raw.VITE_APP_ENV;
  const key = raw.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || raw.VITE_SUPABASE_ANON_KEY?.trim() || "";
  if (!urlValue) problems.push("VITE_SUPABASE_URL is required.");
  else {
    try {
      const url = new URL(urlValue);
      const localHttp = appEnv === "development" && url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if (url.protocol !== "https:" && !localHttp) problems.push("VITE_SUPABASE_URL must use HTTPS (HTTP is allowed only for local development).");
    } catch { problems.push("VITE_SUPABASE_URL must be a valid URL."); }
  }
  if (!key) problems.push("A Supabase publishable/anon key is required.");
  else if (!publicKeyIsSafe(key)) problems.push("The Supabase key is not recognisably public; service-role and secret keys are forbidden.");
  if (appEnv !== "development" && appEnv !== "production") problems.push("VITE_APP_ENV must be development or production.");

  if (problems.length) return { ok: false, problems };
  return { ok: true, env: { supabaseUrl: urlValue, supabaseAnonKey: key, appEnv: appEnv as "development" | "production" } };
}
