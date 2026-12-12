import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { validateEnv } from "./src/config/env.ts";

// Static single-page app, deployed to Cloudflare Pages (build output: dist/).
export default defineConfig(({ command, mode }) => {
  // A production build is refused if the environment is incomplete or exposes anything
  // unsafe. This runs BEFORE any secret could be baked into dist/ (the browser-side
  // check in main.tsx is only a second line of defence).
  if (command === "build") {
    const result = validateEnv(loadEnv(mode, process.cwd(), "VITE_"));
    if (!result.ok) {
      throw new Error(`Refusing to build - unsafe or incomplete environment:\n\n${result.problems.join("\n\n")}`);
    }
  }

  return {
    plugins: [react()],
    build: {
      outDir: "dist",
      // Source maps would publish original source (and anything pasted into it).
      sourcemap: false,
    },
  };
});
