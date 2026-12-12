/**
 * Command line: `npm run scan:bundle`  (runs `tsx scripts/scan-bundle-cli.ts dist`)
 * Exit codes: 0 = clean, 1 = secrets found, 2 = could not scan (missing/empty folder).
 * A scan that could not run is NEVER reported as a pass.
 */
import { statSync } from "node:fs";
import { scanDirectory } from "./scan-bundle.ts";

const dir = process.argv[2] ?? "dist";

try {
  if (!statSync(dir).isDirectory()) throw new Error("not a directory");
} catch {
  console.error(`Folder "${dir}" does not exist. Run "npm run build" first.`);
  process.exit(2);
}

const { scannedFiles, findings } = scanDirectory(dir);
if (scannedFiles === 0) {
  console.error(`No files found in "${dir}". Refusing to report a pass on an empty scan.`);
  process.exit(2);
}
if (findings.length > 0) {
  console.error(`SECRET SCAN FAILED: ${findings.length} finding(s) in ${dir}/`);
  for (const f of findings) console.error(`  ${f.file}: ${f.kind} ${f.sample}`);
  process.exit(1);
}
console.log(`Secret scan passed: ${scannedFiles} files scanned in ${dir}/, no secrets found.`);
