import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/helpers/setup-env.ts"],
    environment: "node",
    // One in-memory MongoDB replica set per file; files run one after another to keep CI light.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000, // first run downloads the mongod binary
  },
});
