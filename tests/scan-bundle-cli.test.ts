import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CLI = resolve("scripts/scan-bundle-cli.ts");
// "tsx" is found on PATH (npm adds node_modules/.bin when running `npm test`).
const run = (dir: string, cli = CLI) => spawnSync("tsx", [cli, dir], { encoding: "utf8" });

function dist(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "cli-"));
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
  return dir;
}

test("CLI exits 1 when a secret is present", () => {
  const dir = dist({ "assets/app.js": 'x="sb_secret_abcdefghijklmnop"' });
  const r = run(dir);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /SECRET SCAN FAILED/, "exit 1 must come from a real detection, not a crash");
  assert.ok(!r.stderr.includes("sb_secret_abcdefghijklmnop"), "report must not echo the full secret");
  rmSync(dir, { recursive: true });
});

test("CLI exits 0 on a clean bundle and says how many files it scanned", () => {
  const dir = dist({ "assets/app.js": "console.log(1)" });
  const r = run(dir);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /1 files scanned/);
  rmSync(dir, { recursive: true });
});

test("CLI exits 2 (never 0) for a missing folder or an empty folder", () => {
  const missing = run(join(tmpdir(), "definitely-not-here-xyz"));
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /does not exist/);
  const empty = mkdtempSync(join(tmpdir(), "empty-"));
  const emptyRun = run(empty);
  assert.equal(emptyRun.status, 2);
  assert.match(emptyRun.stderr, /Refusing to report a pass/);
  rmSync(empty, { recursive: true });
});

test("CLI still scans when launched through a symlinked path", () => {
  const dir = dist({ "assets/app.js": 'x="sb_secret_abcdefghijklmnop"' });
  const link = join(mkdtempSync(join(tmpdir(), "lnk-")), "scripts-link");
  symlinkSync(resolve("scripts"), link);
  const r = run(dir, join(link, "scan-bundle-cli.ts"));
  assert.equal(r.status, 1, "a symlinked launch must not turn the scan into a silent pass");
  assert.match(r.stderr, /SECRET SCAN FAILED/);
  rmSync(dir, { recursive: true });
});

test("scans dotfiles and extensionless files too", () => {
  const dir = dist({ ".env": "KEY=sb_secret_abcdefghijklmnop", "ok.js": "1" });
  const r = run(dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /SECRET SCAN FAILED/);
  rmSync(dir, { recursive: true });
});
