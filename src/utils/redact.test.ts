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

  it("redacts secret patterns inside nested string values", () => {
    const out = redactObject({
      message: "request failed with token=EAABsecret123",
      headers: { authorization: "Authorization: Bearer abc.def.ghi" },
    });
    expect(out.message).toBe("request failed with token=[REDACTED]");
    expect(out.headers.authorization).toBe("Authorization: Bearer [REDACTED]");
  });
});

describe("redactText", () => {
  it("redacts key=value secrets", () => {
    expect(redactText("auth failed, token=EAABsecret123 for job 4"))
      .toBe("auth failed, token=[REDACTED] for job 4");
  });

  it("redacts credential variants and JSON-style fields", () => {
    const input = '{"private_key":"pem-data","service_role":"supabase-secret","client-secret":"abc","credential=xyz"}';
    const output = redactText(input);
    expect(output).not.toContain("pem-data");
    expect(output).not.toContain("supabase-secret");
    expect(output).not.toContain('"abc"');
    expect(output).not.toContain("xyz");
    expect(output).toContain("[REDACTED]");
  });

  it("redacts bearer credentials and PEM private keys", () => {
    expect(redactText("Authorization: Bearer eyJhbGciOi.aGVsbG8.d29ybGQ"))
      .toBe("Authorization: Bearer [REDACTED]");
    const pem = "-----BEGIN PRIVATE KEY-----\\nsecret-material\\n-----END PRIVATE KEY-----";
    expect(redactText(pem)).not.toContain("secret-material");
  });

  it("redacts JWT-shaped strings", () => {
    expect(redactText("Bearer eyJhbGciOi.aGVsbG8.d29ybGQ"))
      .toBe("Bearer [REDACTED]");
  });
});
