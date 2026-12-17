import { BEARER_REGEX, isSensitiveKey, REDACTED, TOKEN_SHAPES } from "./secret-patterns.ts";
export { REDACTED };

const MAX_DEPTH = 40;
const SENSITIVE_ASSIGNMENT = /((?:["']?)(?:password|passwd|pwd|client[_-]?secret|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|token|authorization|credential|private[_-]?key|service[_-]?role)(?:["']?)\s*[:=]\s*)(["'](?:\\.|[^"'])*["']|[^\s&,;]+)/gi;

function jwtRole(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const decoded = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const parsed = JSON.parse(decoded) as { role?: unknown };
    return typeof parsed.role === "string" ? parsed.role : null;
  } catch { return null; }
}

export function containsSecret(value: string): boolean {
  if (TOKEN_SHAPES.some(({ name, regex }) =>
    name === "JWT" ? regex.test(value) && jwtRole(value.match(regex)?.[0] ?? "") !== "anon" : regex.test(value))) return true;
  if (BEARER_REGEX.test(value)) return true;
  if (/\b(?:password|secret|access[_-]?token|refresh[_-]?token|api[_-]?key)\s*[:=]\s*[^\s&,;]+/i.test(value)) return true;
  if (/\b[^\s/:@]+:[^\s/@]{4,}@[^\s/]+/.test(value)) return true;
  return false;
}

export function redactText(input: string): string {
  let out = input.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, REDACTED);
  out = out.replace(/(postgres(?:ql)?|https?):\/\/([^\s/:@]+):([^\s/@]+)@/gi, (_m, scheme: string) => `${scheme}://${REDACTED}@`);
  out = out.replace(/(access_token|refresh_token|client_secret|api_key)=([^\s&]+)/gi, (_m, key: string) => key + "=" + REDACTED);
  out = out.replace(/Authorization:\s*Basic\s+[^\s,;]+/gi, "Authorization: Basic " + REDACTED);
  out = out.replace(/Authorization:\s*Bearer\s+[^\s,;]+/gi, "Authorization: Bearer " + REDACTED);
  out = out.replace(BEARER_REGEX, "Bearer " + REDACTED);
  out = out.replace(SENSITIVE_ASSIGNMENT, (match, prefix: string, value: string) => {
    if (/^\s*authorization\s*:\s*$/i.test(prefix)) return match;
    return prefix + (value.startsWith('"') ? '"[REDACTED]"' : value.startsWith("'") ? "'[REDACTED]'" : REDACTED);
  });
  for (const { name, regex } of TOKEN_SHAPES) {
    out = out.replace(new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : regex.flags + "g"), (token) =>
      name === "JWT" && jwtRole(token) === "anon" ? token : REDACTED);
  }
  return out;
}

export function redactValue<T>(value: T, depth = 0, seen = new WeakSet<object>()): T {
  if (depth > MAX_DEPTH) return "[MAX_DEPTH]" as T;
  if (typeof value === "string") return redactText(value) as T;
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return "[CIRCULAR]" as T;
  seen.add(value);

  if (value instanceof Date) return value.toISOString() as T;
  if (value instanceof Uint8Array) return `[binary ${value.byteLength} bytes]` as T;
  if (value instanceof Error) {
    return { name: value.name, message: redactText(value.message), stack: value.stack ? redactText(value.stack) : undefined } as T;
  }
  if (value instanceof Map) {
    const result: Record<string, unknown> = Object.create(null);
    for (const [key, item] of value.entries()) result[String(key)] = isSensitiveKey(String(key)) ? REDACTED : redactValue(item, depth + 1, seen);
    return result as T;
  }
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1, seen)) as T;

  const result: Record<string, unknown> = Object.create(null);
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (key === "__proto__") continue;
    result[key] = isSensitiveKey(key) ? REDACTED : redactValue(item, depth + 1, seen);
  }
  return result as T;
}
