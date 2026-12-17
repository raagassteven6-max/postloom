import test from "node:test";
import assert from "node:assert/strict";
import { redactObject, redactText } from "./redact";

test("redacts sensitive keys recursively", () => {
  const out = redactObject({ job_type: "import", meta_access_token: "secret", nested: { client_secret: "abc", note: "keep" } });
  assert.equal(out.meta_access_token, "[REDACTED]");
  assert.equal(out.nested.client_secret, "[REDACTED]");
  assert.equal(out.nested.note, "keep");
  assert.equal(out.job_type, "import");
});

test("handles arrays", () => {
  const out = redactObject([{ password: "x" }, { ok: 1 }]);
  const first = out[0] as { password: string };
  const second = out[1] as { ok: number };
  assert.equal(first.password, "[REDACTED]");
  assert.equal(second.ok, 1);
});

test("redacts secret patterns inside nested string values", () => {
  const out = redactObject({ message: "request failed with token=EAABsecret123", headerText: "Authorization: Bearer abc.def.ghi" });
  assert.equal(out.message, "request failed with token=[REDACTED]");
  assert.equal(out.headerText, "Authorization: Bearer [REDACTED]");
});

test("redacts JSON credentials, bearer values, PEM keys and JWT-shaped strings", () => {
  const input = '{"private_key":"pem-data","service_role":"supabase-secret","client-secret":"abc","credential=xyz"}';
  const output = redactText(input);
  for (const secret of ["pem-data", "supabase-secret", '"abc"', "xyz"]) assert.equal(output.includes(secret), false);
  assert.match(redactText("Authorization: Bearer eyJhbGciOi.aGVsbG8.d29ybGQ"), /Authorization: Bearer \[REDACTED\]/);
  assert.match(redactText("Bearer eyJhbGciOi.aGVsbG8.d29ybGQ"), /Bearer \[REDACTED\]/);
});
