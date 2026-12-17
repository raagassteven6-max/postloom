import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    const problems: string[] = [];
    if (!env.VITE_SUPABASE_URL || !/^https?:\/\//i.test(env.VITE_SUPABASE_URL)) {
      problems.push("VITE_SUPABASE_URL must be an HTTP(S) URL.");
    }
    if (!env.VITE_SUPABASE_ANON_KEY?.trim()) {
      problems.push("VITE_SUPABASE_ANON_KEY is required.");
    }
    if (env.VITE_SUPABASE_SERVICE_ROLE_KEY) {
      problems.push("A service-role key must never be exposed through VITE_ variables.");
    }
    if (problems.length) {
      throw new Error(`Refusing to build - unsafe or incomplete environment:\n\n${problems.join("\n")}`);
    }
  }

  return {
    plugins: [react()],
    resolve: { alias: { "@": path.resolve(rootDir, "src") } },
    build: { outDir: "dist", sourcemap: false },
  };
});
