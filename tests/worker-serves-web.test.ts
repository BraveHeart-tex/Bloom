import { fileURLToPath } from "node:url";
import { webRoutes } from "@bloom/contracts/web-routes";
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

function expectWorkerSecurityHeaders(response: {
  headers: { get(name: string): string | null };
}): void {
  expect(response.headers.get("content-security-policy")).toContain(
    "default-src 'none'",
  );
  expect(response.headers.get("strict-transport-security")).toMatch(
    /^max-age=\d+/,
  );
}

describe("API Worker", () => {
  it("serves the built web page as a static asset", async () => {
    const response = await server.fetch("/");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/html/);
    expect(await response.text()).toContain("<title>Bloom</title>");
  });

  it.each(Object.values(webRoutes))(
    "serves the shell with its security headers at %s",
    async (route) => {
      const response = await server.fetch(route, { redirect: "manual" });

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toMatch(/^text\/html/);
      expect(await response.text()).toContain('<div id="root">');
      expectWorkerSecurityHeaders(response);
    },
  );

  it.each(["/no-such-asset", "/assets/missing.js", "/calendar/2026-12-24"])(
    "answers %s, which is no asset or app route, with 404",
    async (path) => {
      const response = await server.fetch(path);

      expect(response.status).toBe(404);
    },
  );

  it("runs before static assets so they carry its security headers", async () => {
    const page = await server.fetch("/");
    const scriptPath = /<script[^>]+src="(\/[^"]+\.js)"/.exec(
      await page.text(),
    )?.[1];
    expect(scriptPath).toBeDefined();
    const script = await server.fetch(scriptPath ?? "");

    expect(script.status).toBe(200);
    expectWorkerSecurityHeaders(page);
    expectWorkerSecurityHeaders(script);
  });
});
