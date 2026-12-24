import { defineConfig } from "vitest/config";

// Tests mock Prisma (see tests/api.test.ts), so no live database is needed.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
