import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanDirectory, scanText } from "../scripts/scan-bundle.ts";

const jwt = (role: string) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.c2lnbmF0dXJlMTIzNDU2`;

function fixture(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "scan-"));
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
  return dir;
}

test("a clean bundle passes", () => {
  const dir = fixture({ "assets/index.js": "console.log('hello')", "index.html": "<html></html>" });
  const r = scanDirectory(dir);
  assert.equal(r.findings.length, 0);
  assert.equal(r.scannedFiles, 2);
  rmSync(dir, { recursive: true });
});

test("the public anon key is allowed", () => {
  assert.equal(scanText("a.js", `const k="${jwt("anon")}"`).length, 0);
});

test("a service-role JWT is flagged", () => {
  const f = scanText("a.js", `const k="${jwt("service_role")}"`);
  assert.equal(f.length, 1);
  assert.equal(f[0]?.kind, "JWT");
});

test("provider keys are flagged, and the report masks them", () => {
  const secret = "gsk_abcdefghijklmnopqrstuvwxyz1234";
  const f = scanText("a.js", `fetch(x,{headers:{a:"${secret}"}})`);
  assert.equal(f.length, 1);
  assert.ok(!f[0]?.sample.includes(secret));
});

test("secrets inside source maps are caught", () => {
  const dir = fixture({ "assets/index.js.map": '{"sourcesContent":["const t=\\"EAAGm0PX4ZCpsBAKtestTESTtestTESTtestTESTtest\\""]}', "x.js": "1" });
  assert.equal(scanDirectory(dir).findings.length, 1);
  rmSync(dir, { recursive: true });
});
