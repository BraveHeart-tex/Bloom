import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineProject } from "vitest/config";

export default defineProject(async () => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc", environment: "dev" },
      miniflare: {
        bindings: {
          GOOGLE_CLIENT_ID: "bloom-test-client",
          GOOGLE_CLIENT_SECRET: "bloom-test-secret",
        },
      },
    }),
  ],
  test: {
    name: "worker",
    include: ["src/**/*.test.ts"],
    provide: {
      migrations: await readD1Migrations(
        new URL("./migrations", import.meta.url).pathname,
      ),
    },
  },
}));
