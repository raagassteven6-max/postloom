import { test } from "node:test";
import assert from "node:assert/strict";
import { validateEnv } from "../src/config/env.ts";

const good = {
  VITE_SUPABASE_URL: "https://abcd.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc123",
  VITE_APP_ENV: "development",
};
const jwt = (role: string) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.c2lnbmF0dXJlMTIzNDU2`;

test("accepts a valid configuration", () => {
  const r = validateEnv(good);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.env.supabaseUrl, "https://abcd.supabase.co");
    assert.equal(r.env.appEnv, "development");
  }
});

test("VITE_APP_ENV is required (a production build must not silently pass as development)", () => {
  const { VITE_APP_ENV: _omitted, ...withoutEnv } = good;
  assert.equal(validateEnv(withoutEnv).ok, false);
});

test("production build cannot point at an http:// Supabase URL", () => {
  assert.equal(validateEnv({ ...good, VITE_APP_ENV: "production", VITE_SUPABASE_URL: "http://127.0.0.1:54321" }).ok, false);
});

test("rejects unknown VITE_ variables (allowlist), even with innocent names", () => {
  assert.equal(validateEnv({ ...good, VITE_SOMETHING_ELSE: "x" }).ok, false);
});

test("rejects publishable keys that are not recognisably public", () => {
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_PUBLISHABLE_KEY: "abcdef0123456789opaque" }).ok, false);
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_PUBLISHABLE_KEY: jwt("authenticated") }).ok, false);
});

test("reports every missing variable at once", () => {
  const r = validateEnv({});
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.problems.length, 3); // url, key, app env
});

test("rejects http:// except for localhost", () => {
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_URL: "http://abcd.supabase.co" }).ok, false);
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_URL: "http://127.0.0.1:54321" }).ok, true); // development only
});

test("rejects a malformed URL", () => {
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_URL: "not a url" }).ok, false);
});

test("rejects a service-role JWT in the publishable key", () => {
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_PUBLISHABLE_KEY: jwt("service_role") }).ok, false);
});

test("accepts an anon-role JWT (legacy publishable key)", () => {
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_PUBLISHABLE_KEY: jwt("anon") }).ok, true);
});

test("rejects a new-style secret key", () => {
  assert.equal(validateEnv({ ...good, VITE_SUPABASE_PUBLISHABLE_KEY: "sb_secret_abcdefghijkl" }).ok, false);
});

test("rejects secret-looking VITE_ variable names", () => {
  for (const name of ["VITE_SERVICE_ROLE_KEY", "VITE_SUPABASE_SERVICE_KEY", "VITE_TOKEN_ENCRYPTION_KEY", "VITE_META_APP_SECRET", "VITE_GROQ_API_KEY", "VITE_DB_PASSWORD"]) {
    const r = validateEnv({ ...good, [name]: "x" });
    assert.equal(r.ok, false, name);
  }
});

test("ignores secret-looking names that are not VITE_ (they are not bundled)", () => {
  assert.equal(validateEnv({ ...good, SERVICE_ROLE_KEY: "x" }).ok, true);
});

test("rejects an unknown VITE_APP_ENV", () => {
  assert.equal(validateEnv({ ...good, VITE_APP_ENV: "staging" }).ok, false);
});
