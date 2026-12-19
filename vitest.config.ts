import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: [
      "packages/*/**/*.test.ts",
      "apps/{api,worker}/**/*.test.ts",
    ],
    env: {
      DATABASE_URL: "postgresql://viggilan:viggilan@localhost:5432/viggilan_test",
      REDIS_CONNECTION_URL: "redis://localhost:6379/15",
    },
  },
});
