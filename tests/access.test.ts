import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAccess, type AuthStatus, type OwnerStatus } from "../src/modules/auth/access.ts";

test("only a confirmed owner is ever allowed", () => {
  const auths: AuthStatus[] = ["loading", "signed_out", "signed_in"];
  const owners: OwnerStatus[] = ["unknown", "checking", "owner", "not_owner", "error"];
  for (const a of auths) {
    for (const o of owners) {
      const allowed = resolveAccess(a, o) === "allowed";
      assert.equal(allowed, a === "signed_in" && o === "owner", `${a}/${o}`);
    }
  }
});

test("signed-out visitors are sent to login, regardless of owner status", () => {
  assert.equal(resolveAccess("signed_out", "owner"), "signed_out");
});

test("a signed-in non-owner is told they are not authorized", () => {
  assert.equal(resolveAccess("signed_in", "not_owner"), "not_owner");
});

test("a failed owner check fails closed", () => {
  assert.equal(resolveAccess("signed_in", "error"), "owner_check_failed");
});

test("session restore shows loading, not login flash", () => {
  assert.equal(resolveAccess("loading", "unknown"), "loading");
  assert.equal(resolveAccess("signed_in", "checking"), "loading");
});
