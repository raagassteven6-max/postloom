import { describe, expect, it } from "vitest";
import { redactObject, redactText } from "./redact";
describe("redactObject", () => {
  it("redacts sensitive keys recursively", () => {
    const out = redactObject({ job_type: "import", meta_access_token: "secret", nested: { client_secret: "abc", note: "keep" } });
    expect(out.meta_access_token).toBe("[REDACTED]");
    expect(out.nested.client_secret).toBe("[REDACTED]");
    expect(out.nested.note).toBe("keep");
    expect(out.job_type).toBe("import");
  });
  it("handles arrays", () => {
    const out = redactObject([{ password: "x" }, { ok: 1 }]);
    expect(out[0].password).toBe("[REDACTED]");
    expect(out[1].ok).toBe(1);
  });
});
describe("redactText", () => {
  it("redacts key=value secrets", () => expect(redactText("auth failed, token=EAABsecret123 for job 4")).toBe("auth failed, token=[REDACTED] for job 4"));
  it("redacts JWT-shaped strings", () => expect(redactText("Bearer eyJhbGciOi.aGVsbG8.d29ybGQ")).toBe("Bearer [REDACTED_JWT]"));
});
