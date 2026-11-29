import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom", globals: true, css: false, include: ["tests/vitest/**/*.test.{js,jsx}"], setupFiles: ["tests/vitest/setup.js"], testTimeout: 30000 },
});
