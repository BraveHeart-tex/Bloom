import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { webRoutes } from "@bloom/contracts/web-routes";
import { createTestHarness } from "wrangler";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startHarness, stopHarness } from "./harness-timeline";

const webBuild = fileURLToPath(new URL("../apps/web/dist", import.meta.url));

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
  await startHarness(server);
});

afterAll(async () => {
  await stopHarness(server);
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
    expect(await script.text()).not.toBe("");
    expectWorkerSecurityHeaders(page);
    expectWorkerSecurityHeaders(script);
  });

  it("serves an installable standalone manifest without a maskable icon", async () => {
    const response = await server.fetch("/manifest.webmanifest");

    expect(response.headers.get("content-type")).toMatch(
      /^application\/manifest\+json/,
    );
    expectWorkerSecurityHeaders(response);
    expect(await response.json()).toEqual({
      id: "/",
      name: "Bloom",
      short_name: "Bloom",
      start_url: "/",
      scope: "/",
      display: "standalone",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    });
  });

  it("links the manifest and the Apple touch icon from the page", async () => {
    const html = await (await server.fetch("/")).text();

    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain(
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png"',
    );
  });

  it.each([
    ["/apple-touch-icon.png", 180],
    ["/icons/icon-192.png", 192],
    ["/icons/icon-512.png", 512],
  ])("serves %s as an opaque square PNG of %i pixels", async (path, size) => {
    const response = await server.fetch(path);
    const png = Buffer.from(await response.arrayBuffer());
    const rgbWithoutAlpha = 2;

    expect(png.toString("latin1", 1, 4)).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
    expect(png.readUInt8(25)).toBe(rgbWithoutAlpha);
    expect(png.includes("tRNS")).toBe(false);
  });

  it("serves a revalidated root worker that lists every built file", async () => {
    const response = await server.fetch("/service-worker.js");
    const script = await response.text();
    const built = readdirSync(webBuild, {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile() && entry.name !== "service-worker.js")
      .map((entry) => relative(webBuild, join(entry.parentPath, entry.name)));

    expect(response.headers.get("content-type")).toMatch(/javascript/);
    expect(response.headers.get("cache-control")).toContain("must-revalidate");
    expectWorkerSecurityHeaders(response);
    expect(built).toContain("index.html");
    expect(built.filter((path) => !script.includes(`"${path}"`))).toEqual([]);
  });
});
