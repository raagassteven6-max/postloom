import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateEnv } from "./src/config/env-validation.ts";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const result = validateEnv(loadEnv(mode, process.cwd(), "VITE_"));
    if (!result.ok) {
      throw new Error(`Refusing to build - unsafe or incomplete environment:\n\n${result.problems.join("\n")}`);
    }
  }
  return {
    plugins: [react()],
    resolve: { alias: { "@": path.resolve(rootDir, "src") } },
    build: { outDir: "dist", sourcemap: false },
  };
});
