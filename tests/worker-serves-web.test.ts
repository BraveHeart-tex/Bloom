import { fileURLToPath } from "node:url";
import { createTestHarness } from "wrangler";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const server = createTestHarness({
  workers: [
    {
      configPath: fileURLToPath(
        new URL("../apps/api/wrangler.jsonc", import.meta.url),
      ),
    },
  ],
});

beforeAll(async () => {
  await server.listen();
});

afterAll(async () => {
  await server.close();
});

describe("API Worker", () => {
  it("serves the built web page as a static asset", async () => {
    const response = await server.fetch("/");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/html/);
    expect(await response.text()).toContain("<title>Bloom</title>");
  });

  it("answers requests that match no asset with 404", async () => {
    const response = await server.fetch("/no-such-asset");

    expect(response.status).toBe(404);
  });
});
