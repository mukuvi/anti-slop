import path from "node:path";
import { defineConfig } from "vitest/config";

const root = process.cwd();

export default defineConfig({
  resolve: {
    alias: {
      "@antislop/core": path.join(root, "packages/core/src/index.ts"),
      "@antislop/providers": path.join(root, "packages/providers/src/index.ts"),
      "@antislop/browser-qa": path.join(root, "packages/browser-qa/src/index.ts"),
      "@antislop/backend": path.join(root, "packages/backend/src/index.ts"),
      "@antislop/mcp": path.join(root, "packages/mcp/src/index.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    testTimeout: 45_000,
    hookTimeout: 45_000,
    fileParallelism: false,
    reporters: ["default"],
  },
});
