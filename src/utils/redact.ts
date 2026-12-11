const SENSITIVE_KEY = /(password|secret|token|api[_-]?key|authorization|credential|private[_-]?key|service[_-]?role)/i;
const SENSITIVE_ASSIGNMENT = /((?:["']?)(?:password|client[_-]?secret|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|token|authorization|credential|private[_-]?key|service[_-]?role)(?:["']?)\s*[:=]\s*)("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[^\s&,;]+)/gi;

export function redactObject<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => redactObject(item)) as T;
  if (typeof value === "string") return redactText(value) as T;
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
  let output = value.replace(
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    "[REDACTED_PRIVATE_KEY]",
  );
  output = output.replace(
    /(^|\n)(\s*authorization\s*:\s*)(?:Bearer\s+)?[^\s&,;]+/gim,
    (_match, lineStart: string, prefix: string) => lineStart + prefix + "Bearer [REDACTED]",
  );
  output = output.replace(
    /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
    "Bearer [REDACTED]",
  );
  output = output.replace(
    SENSITIVE_ASSIGNMENT,
    (match: string, prefix: string, secretValue: string) => {
      // The Authorization header rule above has already normalized header values.
      // Preserve its Bearer scheme so the following Bearer rule can redact the credential.
      if (/^\s*authorization\s*:\s*$/i.test(prefix)) return match;
      return prefix + (secretValue.startsWith('"') ? '"[REDACTED]"' : secretValue.startsWith("'") ? "'[REDACTED]'" : "[REDACTED]");
    },
  );
  return output.replace(
    /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g,
    "[REDACTED_JWT]",
  );
}
