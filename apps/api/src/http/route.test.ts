import { env } from "cloudflare:workers";
import { emptyRequest } from "@bloom/contracts";
import { describe, expect, test } from "vitest";
import { origin } from "../test-support/browser";
import { route } from "./route";

const throwing = route(emptyRequest, () =>
  Promise.reject(new Error("SELECT secret FROM account")),
);
const post = (body: string) =>
  new Request(`${origin}/api/example`, {
    method: "POST",
    body,
    headers: { origin, "content-type": "application/json" },
  });

function expectSafeHeaders(response: Response) {
  expect(response.headers.get("content-security-policy")).toContain(
    "default-src 'none'",
  );
  expect(response.headers.get("strict-transport-security")).toMatch(
    /^max-age=\d+/,
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
}

describe("route", () => {
  test.each([
    ["fails its schema", '{"extra":1}', 400, "invalid-request"],
    ["reaches a handler that throws", "{}", 500, "internal"],
  ])(
    "answers a JSON request that %s with a safe code",
    async (_, body, status, error) => {
      const response = await throwing(post(body), env);

      expect(response.status).toBe(status);
      expect(await response.text()).toBe(JSON.stringify({ error }));
      expectSafeHeaders(response);
    },
  );

  test.each([
    ["fails its schema", "?extra=1"],
    ["reaches a handler that throws", ""],
  ])(
    "returns a navigation that %s to the app with a safe code",
    async (_, query) => {
      const response = await throwing(
        new Request(`${origin}/api/example${query}`),
        env,
      );

      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("/?sign-in=failed");
      expectSafeHeaders(response);
    },
  );
});
