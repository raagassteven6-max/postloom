const SENSITIVE_KEY = /(password|secret|token|api[_-]?key|authorization|credential|private[_-]?key|service[_-]?role)/i;

export function redactObject<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => redactObject(item)) as T;
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      output[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactObject(item);
    }
    return output as T;
  }
  return value;
}

export function redactText(value: string): string {
  const jwtRedacted = value.replace(/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g, "[REDACTED_JWT]");
  return jwtRedacted.replace(/\b(password|client_secret|api[_-]?key|access_token|refresh_token|token|authorization)=([^\s&,;]+)/gi,
    (_match, key: string) => `${key}=[REDACTED]`);
}
