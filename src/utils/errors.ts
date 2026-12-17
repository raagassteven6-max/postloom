import { redactText } from "../../supabase/functions/_shared/redact.ts";

export interface SafeAuthError {
  title: string;
  explanation: string;
  technical: string;
}

export function describeAuthError(error: unknown): SafeAuthError {
  const candidate = error as { message?: unknown; status?: unknown } | null;
  const raw = typeof candidate?.message === "string" ? candidate.message : "";
  const message = redactText(raw).slice(0, 240);
  const status = typeof candidate?.status === "number" ? candidate.status : undefined;

  if (status === 429) return {
    title: "Too many attempts",
    explanation: "There have been too many sign-in attempts.\nWait a little while, then try again.",
    technical: "Authentication rate limit reached.",
  };
  if (/invalid login credentials/i.test(raw)) return {
    title: "Sign-in failed",
    explanation: "The email address or password is incorrect.\nCheck your details and try again.",
    technical: "Invalid login credentials.",
  };
  if (error instanceof TypeError && /fetch|network/i.test(raw)) return {
    title: "Cannot reach the server",
    explanation: "Postloom could not contact the sign-in service.\nCheck your internet connection and try again.",
    technical: "Network request failed.",
  };
  return {
    title: "Unable to sign in",
    explanation: "Something prevented sign-in.\nPlease try again; if the problem continues, check the application configuration.",
    technical: message || "Unknown authentication error.",
  };
}
