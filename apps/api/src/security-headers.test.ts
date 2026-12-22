import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const expectedContentSecurityPolicy =
  "default-src 'none'; script-src 'self'; worker-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

const expectedStrictTransportSecurity = "max-age=63072000; includeSubDomains";

function get(path: string): Promise<Response> {
  return exports.default.fetch(`https://bloom.example${path}`);
}

async function builtScriptPath(): Promise<string> {
  const html = await (await get("/")).text();
  const path = /<script[^>]+src="(\/[^"]+\.js)"/.exec(html)?.[1];
  if (path === undefined) {
    throw new Error("the built page references no script asset");
  }
  return path;
}

const responseClasses: [string, () => Promise<string>, number][] = [
  ["HTML page", () => Promise.resolve("/"), 200],
  ["static asset", builtScriptPath, 200],
  ["API path", () => Promise.resolve("/api/session"), 404],
  ["unmatched path", () => Promise.resolve("/no-such-asset"), 404],
];

describe("Worker security headers", () => {
  it.each(responseClasses)(
    "sets the CSP and HSTS on the %s response",
    async (_, path, status) => {
      const response = await get(await path());

      expect(response.status).toBe(status);
      expect(response.headers.get("content-security-policy")).toBe(
        expectedContentSecurityPolicy,
      );
      expect(response.headers.get("strict-transport-security")).toBe(
        expectedStrictTransportSecurity,
      );
    },
  );

  it.each(["/api", "/api/session", "/api/auth/complete"])(
    "answers the API path %s with no-store",
    async (path) => {
      const response = await get(path);

      expect(response.headers.get("cache-control")).toBe("no-store");
    },
  );
});
