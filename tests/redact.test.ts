import { test } from "node:test";
import assert from "node:assert/strict";
import { redactText, redactValue, containsSecret, REDACTED } from "../supabase/functions/_shared/redact.ts";
import { isSensitiveKey } from "../supabase/functions/_shared/secret-patterns.ts";
import { describeAuthError } from "../src/utils/errors.ts";

// Same samples as supabase/tests/10_database_tests.sql, so TS and SQL stay in sync.
const SAMPLES = {
  meta: "EAAGm0PX4ZCpsBAKtestTESTtestTESTtestTESTtest",
  google_api: "AIzaSyA1234567890abcdefghijklmnopqrstuv",
  google_access: "ya29.a0AfH6SMBabcdefghijklmnopqrstuv",
  google_refresh: "1//abcdefghijklmnopqrstuvwxyz",
  groq: "gsk_abcdefghijklmnopqrstuvwxyz1234",
  supabase_secret: "sb_secret_abcdefghijklmnop",
  jwt: "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2lnbmF0dXJlMTIzNDU2",
} as const;

for (const [name, secret] of Object.entries(SAMPLES)) {
  test(`redacts ${name} inside text`, () => {
    const out = redactText(`failed calling API with ${secret} please retry`);
    assert.ok(!out.includes(secret));
    assert.ok(out.includes(REDACTED));
    assert.ok(out.startsWith("failed calling API with "));
    assert.ok(out.endsWith(" please retry"));
  });
}

test("redacts bearer headers but keeps the word Bearer", () => {
  assert.equal(redactText("Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123"), `Authorization: Bearer ${REDACTED}`);
});

test("leaves ordinary text alone", () => {
  assert.equal(redactText("Published 3 photos to Page 123"), "Published 3 photos to Page 123");
  assert.equal(containsSecret("nothing here"), false);
  assert.equal(containsSecret(SAMPLES.groq), true);
});

test("redactValue: sensitive keys, nesting, arrays; preserves prompt_tokens", () => {
  const out = redactValue({
    access_token: "abc",
    page_access_token: "def",
    prompt_tokens: 42,
    nested: { client_secret: "s", ok: "fine" },
    list: [{ password: "p" }],
    msg: `bad ${SAMPLES.meta}`,
  }) as Record<string, any>;
  assert.equal(out.access_token, REDACTED);
  assert.equal(out.page_access_token, REDACTED);
  assert.equal(out.prompt_tokens, 42);
  assert.equal(out.nested.client_secret, REDACTED);
  assert.equal(out.nested.ok, "fine");
  assert.equal(out.list[0].password, REDACTED);
  assert.equal(out.msg, `bad ${REDACTED}`);
});

test("redactValue: Error objects are scrubbed, not dropped", () => {
  const out = redactValue(new Error(`boom ${SAMPLES.groq}`)) as { message: string };
  assert.ok(!out.message.includes(SAMPLES.groq));
});

test("redactValue: survives circular-depth input without crashing", () => {
  let deep: Record<string, unknown> = {};
  const root = deep;
  for (let i = 0; i < 50; i++) { const n: Record<string, unknown> = {}; deep.n = n; deep = n; }
  assert.doesNotThrow(() => redactValue(root));
});

test("auth error messages never echo secrets", () => {
  const e = describeAuthError(new Error(`weird failure for key ${SAMPLES.groq}`));
  assert.ok(!e.technical.includes(SAMPLES.groq));
  assert.ok(!e.explanation.includes(SAMPLES.groq));
});

test("auth errors: known cases get helpful multi-line explanations", () => {
  const bad = describeAuthError({ message: "Invalid login credentials", status: 400 });
  assert.equal(bad.title, "Sign-in failed");
  assert.ok(bad.explanation.includes("\n"));
  assert.equal(describeAuthError({ message: "x", status: 429 }).title, "Too many attempts");
  assert.equal(describeAuthError(new TypeError("Failed to fetch")).title, "Cannot reach the server");
});

// ---- additions after independent review ----
test("redacts URL credentials, key=value secrets, basic auth, GitHub tokens", () => {
  assert.equal(redactText("connect postgres://u:hunter2pass@db.host/app now"), "connect postgres://[REDACTED]@db.host/app now");
  assert.equal(redactText("GET /v1/me?access_token=123456789012345|abcDEF&x=1"), "GET /v1/me?access_token=[REDACTED]&x=1");
  assert.equal(redactText("Authorization: Basic dXNlcjpwYXNzd29yZDEyMzQ1"), "Authorization: Basic [REDACTED]");
  assert.equal(redactText("token ghp_abcdefghijklmnopqrstuvwxyz0123456789 end"), "token [REDACTED] end");
});

test("does not mangle a path that merely contains 1//", () => {
  assert.equal(redactText("file /srv/data/1//abcdefghijklmnopqrstuvwxyz ok"), "file /srv/data/1//abcdefghijklmnopqrstuvwxyz ok");
});

test("sensitive-key detection covers naming styles, but not counters", () => {
  for (const k of ["accessToken", "refreshToken", "clientSecret", "x-api-key", "api-key", "private-key", "secret_key", "Authorization", "pwd", "jwt"]) {
    assert.equal(isSensitiveKey(k), true, k);
  }
  for (const k of ["prompt_tokens", "max_tokens", "token_count", "token_type", "page_name", "title"]) {
    assert.equal(isSensitiveKey(k), false, k);
  }
});

test("redactValue handles camelCase keys, dates, binary, maps, __proto__, and cycles", () => {
  const circular: Record<string, unknown> = { name: "loop" };
  circular.self = circular;
  const out = redactValue({
    accessToken: "opaque",
    "x-api-key": "k",
    when: new Date("2026-12-12T00:00:00Z"),
    bytes: new Uint8Array(4),
    map: new Map([["password", "p"], ["ok", "fine"]]),
    circular,
    ...JSON.parse('{"__proto__": {"polluted": true}}'),
  }) as Record<string, any>;
  assert.equal(out.accessToken, REDACTED);
  assert.equal(out["x-api-key"], REDACTED);
  assert.equal(out.when, "2026-12-12T00:00:00.000Z");
  assert.equal(out.bytes, "[binary 4 bytes]");
  assert.equal(out.map.password, REDACTED);
  assert.equal(out.map.ok, "fine");
  assert.equal(out.circular.self, "[CIRCULAR]");
  assert.equal(({} as any).polluted, undefined);
});
