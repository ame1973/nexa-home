import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";
import { sonnerCSP } from "../../scripts/sonner-csp.mjs";
import { webBundleBudget } from "../../scripts/web-bundle-budget.mjs";

export default defineConfig({
  plugins: [sonnerCSP(), react(), tailwindcss(), webBundleBudget()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    outDir: "../../internal/web/dist",
    emptyOutDir: true,
    assetsDir: "static",
    sourcemap: false,
    target: "es2022",
  },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8080",
      "/assets": "http://127.0.0.1:8080",
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      reportsDirectory: "../../coverage/web",
      exclude: [
        "src/lib/api/schema.d.ts",
        "src/components/ui/**",
        "src/test/**",
      ],
    },
  },
});
