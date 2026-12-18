import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateEnv } from "./src/config/env-validation.ts";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const loadedEnv = loadEnv(mode, process.cwd(), "VITE_");
    // Vercel injects its own VITE_* system variables. Validate only Postloom's
    // explicitly supported public application variables; runtime validation
    // still rejects unknown VITE_* values supplied to the application.
    const result = validateEnv({
      VITE_SUPABASE_URL: loadedEnv.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: loadedEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
      VITE_SUPABASE_ANON_KEY: loadedEnv.VITE_SUPABASE_ANON_KEY,
      VITE_APP_ENV: loadedEnv.VITE_APP_ENV,
    });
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
