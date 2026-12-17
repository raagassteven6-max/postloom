export const REDACTED = "[REDACTED]";

const SENSITIVE_KEY = /(?:password|passwd|pwd|secret|token|api[_-]?key|authorization|credential|private[_-]?key|service[_-]?role|\bjwt\b)/i;
const COUNTER_KEY = /^(?:prompt_tokens|max_tokens|token_count|token_type)$/i;

export function isSensitiveKey(key: string): boolean {
  const normalized = key.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (["prompttokens", "maxtokens", "tokencount", "tokentype"].includes(normalized)) return false;
  return SENSITIVE_KEY.test(key) || /^(?:access|refresh|client|private|service).*?(?:token|secret|key)$/i.test(normalized);
}

export const TOKEN_SHAPES: Array<{ name: string; regex: RegExp }> = [
  { name: "Meta token", regex: /\bEA[A-Z0-9]{20,}\b/i },
  { name: "Google API key", regex: /\bAIza[0-9A-Za-z_-]{20,}\b/ },
  { name: "Google access token", regex: /\bya29\.[0-9A-Za-z_-]{15,}\b/ },
  { name: "Google refresh token", regex: /\b1\/\/[A-Za-z0-9_-]{20,}\b/ },
  { name: "Groq key", regex: /\bgsk_[A-Za-z0-9]{20,}\b/ },
  { name: "Supabase secret key", regex: /\bsb_secret_[A-Za-z0-9_-]{12,}\b/ },
  { name: "GitHub token", regex: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/ },
  { name: "JWT", regex: /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/ },
];

export const BEARER_REGEX = /\bBearer\s+[A-Za-z0-9._~+/-]{12,}={0,2}/i;
