/**
 * Library half of the bundle secret scanner. The command-line entry point is
 * scripts/scan-bundle-cli.ts (kept separate so tests can import this file
 * without accidentally running a scan).
 *
 * Why: everything in dist/ is public. A leaked service-role key or provider
 * token there is a full compromise.
 *
 * The Supabase publishable/anon key IS expected in the bundle (it is designed
 * to be public and is protected by RLS), so JWTs are decoded and only flagged
 * when their role is not "anon".
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { BEARER_REGEX, TOKEN_SHAPES } from "../supabase/functions/_shared/secret-patterns.ts";

export interface Finding {
  readonly file: string;
  readonly kind: string;
  readonly sample: string; // truncated, so the scan report itself does not leak the secret
}

// Files we know are binary. Everything else (dotfiles, extensionless, .cjs, ...) IS scanned.
const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".ico", ".woff", ".woff2", ".ttf", ".otf", ".eot",
  ".mp4", ".webm", ".mp3", ".pdf", ".zip", ".gz", ".wasm",
]);

function jwtRole(token: string): string | null {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return null;
    const b64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(Buffer.from(b64, "base64").toString("utf8")) as { role?: unknown };
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

const mask = (s: string): string => `${s.slice(0, 6)}…(${s.length} chars)`;

export function scanText(file: string, text: string): Finding[] {
  const findings: Finding[] = [];
  for (const { name, regex } of TOKEN_SHAPES) {
    for (const match of text.matchAll(new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : regex.flags + "g"))) {
      if (name === "JWT" && jwtRole(match[0]) === "anon") continue; // expected public key
      findings.push({ file, kind: name, sample: mask(match[0]) });
    }
  }
  for (const match of text.matchAll(new RegExp(BEARER_REGEX.source, "gi"))) {
    findings.push({ file, kind: "Bearer token", sample: mask(match[0]) });
  }
  return findings;
}

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

export function scanDirectory(dir: string): { scannedFiles: number; findings: Finding[] } {
  let scannedFiles = 0;
  const findings: Finding[] = [];
  for (const file of walk(dir)) {
    if (BINARY_EXTENSIONS.has(extname(file).toLowerCase())) continue;
    scannedFiles += 1;
    findings.push(...scanText(file, readFileSync(file, "utf8")));
  }
  return { scannedFiles, findings };
}
