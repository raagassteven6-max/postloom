import { describe, expect, it } from "vitest";
import { redactObject, redactText } from "./redact";

describe("redactObject", () => {
  it("redacts values whose keys look sensitive", () => {
    const input = {
      job_type: "import",
      meta_access_token: "EAABsbSecretValue",
      nested: { client_secret: "abc123", note: "keep me" },
    };
    const out = redactObject(input);
    expect(out.meta_access_token).toBe("[REDACTED]");
    expect(out.nested.client_secret).toBe("[REDACTED]");
    expect(out.nested.note).toBe("keep me");
    expect(out.job_type).toBe("import");
  });

  it("handles arrays and leaves ordinary values intact", () => {
    const out = redactObject([{ password: "x" }, { ok: 1 }]);
    expect(out[0].password).toBe("[REDACTED]");
    expect(out[1].ok).toBe(1);
  });
});

describe("redactText", () => {
  it("redacts key=value style secrets", () => {
    expect(redactText("auth failed, token=EAABsecret123 for job 4")).toBe(
      "auth failed, token=[REDACTED] for job 4"
    );
  });

  it("redacts JWT-shaped strings", () => {
    const jwt = "eyJhbGciOi.aGVsbG8.d29ybGQ";
    expect(redactText(`Bearer ${jwt}`)).toBe("Bearer [REDACTED_JWT]");
  });
});
