import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Unit tests live in tests/. Playwright specs in e2e/ run under `npm run e2e`.
    include: ["tests/**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**"],
  },
});
