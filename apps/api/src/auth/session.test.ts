import { createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import worker from "../index";
import {
  disableAccount,
  migratedDatabase,
  seedAccount,
  seedSession,
  sessionCount,
} from "../store/test-support/database";
import { browser, origin } from "../test-support/browser";
import { sha256 } from "./secret";

const start = Date.UTC(2026, 0, 5, 12);
const expiry = start + 60_000;
const ada = { id: "account-ada", email: "ada@example.com" };
const grace = { id: "account-grace", email: "grace@example.com" };
const sessionCookie = "__Host-bloom-session";

beforeEach(async () => {
  vi.setSystemTime(start);
  await migratedDatabase();
  await seedAccount(ada);
  await seedAccount(grace);
});

afterEach(() => {
  vi.useRealTimers();
});

type Client = ReturnType<typeof browser>;

async function openSession(
  client: Client,
  account: { id: string },
  expiresAt = expiry,
) {
  const sessionId = `session-of-${account.id}`;
  await seedSession({
    idHash: await sha256(sessionId),
    accountId: account.id,
    expiresAt,
  });
  client.cookies.set(sessionCookie, sessionId);
}

async function status(client: Client): Promise<unknown> {
  return (await client.post("/api/session/status")).json();
}

describe("sessions", () => {
  test("report their account until they expire", async () => {
    const client = browser();
    await openSession(client, ada);

    vi.setSystemTime(expiry - 1);
    const before = await status(client);
    vi.setSystemTime(expiry);
    const after = await status(client);

    expect(before).toEqual({
      state: "signed-in",
      accountId: ada.id,
      email: ada.email,
    });
    expect(after).toEqual({ state: "signed-out" });
  });

  test("are swept once expired, and only then", async () => {
    await openSession(browser(), ada);
    const later = browser();
    await openSession(later, grace, expiry + 1);

    vi.setSystemTime(expiry);
    await worker.scheduled(createScheduledController(), env);

    expect(await sessionCount()).toBe(1);
    expect(await status(later)).toMatchObject({ accountId: grace.id });
  });

  test("report an account whose access was removed", async () => {
    const client = browser();
    await openSession(client, ada);
    await disableAccount(ada.id);

    expect(await status(client)).toEqual({ state: "revoked" });
  });

  test("sign-out revokes only the caller's session and repeats safely", async () => {
    const adaClient = browser();
    const graceClient = browser();
    await openSession(adaClient, ada);
    await openSession(graceClient, grace);
    const stolen = adaClient.cookies.get(sessionCookie) ?? "";

    const first = await adaClient.post("/api/session/sign-out");
    const cleared = !adaClient.cookies.has(sessionCookie);
    const second = await adaClient.post("/api/session/sign-out");
    adaClient.cookies.set(sessionCookie, stolen);

    expect(await first.json()).toEqual({ state: "signed-out" });
    expect(cleared).toBe(true);
    expect(second.status).toBe(200);
    expect(await status(adaClient)).toEqual({ state: "signed-out" });
    expect(await status(graceClient)).toMatchObject({ accountId: grace.id });
  });
});

describe("JSON operations", () => {
  const paths = ["/api/session/status", "/api/session/sign-out"];
  const rejections: [string, string, Record<string, string>, number, string][] =
    [
      [
        "another origin",
        "{}",
        { origin: "https://evil.example" },
        403,
        "forbidden-origin",
      ],
      [
        "another content type",
        "{}",
        { "content-type": "text/plain" },
        415,
        "unsupported-media-type",
      ],
      [
        "an oversized body",
        JSON.stringify({ padding: "x".repeat(16_384) }),
        {},
        413,
        "too-large",
      ],
      ["malformed JSON", "{", {}, 400, "invalid-request"],
      [
        "a caller-supplied account ID",
        '{"accountId":"account-grace"}',
        {},
        400,
        "invalid-request",
      ],
    ];

  test.each(
    paths.flatMap((path) =>
      rejections.map((rejection) => [path, ...rejection] as const),
    ),
  )(
    "%s rejects %s and keeps the session",
    async (path, _, body, headers, expectedStatus, error) => {
      const client = browser();
      await openSession(client, ada);

      const response = await client.post(path, body, headers);

      expect(response.status).toBe(expectedStatus);
      expect(await response.json()).toEqual({ error });
      expect(await sessionCount()).toBe(1);
    },
  );

  test("reject a request without an Origin", async () => {
    const response = await worker.fetch(
      new Request<unknown, IncomingRequestCfProperties>(
        `${origin}/api/session/sign-out`,
        {
          method: "POST",
          body: "{}",
          headers: { "content-type": "application/json" },
        },
      ),
      env,
    );

    expect(response.status).toBe(403);
  });

  test("answer a client over its rate limit with a safe code", async () => {
    const response = await worker.fetch(
      new Request<unknown, IncomingRequestCfProperties>(
        `${origin}/api/session/status`,
        {
          method: "POST",
          body: "{}",
          headers: { origin, "content-type": "application/json" },
        },
      ),
      {
        ...env,
        RATE_LIMITER: { limit: () => Promise.resolve({ success: false }) },
      },
    );

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "rate-limited" });
  });

  test("limit each client and operation on its own", async () => {
    const used = new Set<string>();
    const oncePerKey: RateLimit = {
      limit: ({ key }) => {
        const success = !used.has(key);
        used.add(key);
        return Promise.resolve({ success });
      },
    };
    const statusCode = async (address: string, path: string) => {
      const request = new Request<unknown, IncomingRequestCfProperties>(
        `${origin}${path}`,
        {
          method: "POST",
          body: "{}",
          headers: {
            origin,
            "content-type": "application/json",
            "cf-connecting-ip": address,
          },
        },
      );
      const response = await worker.fetch(request, {
        ...env,
        RATE_LIMITER: oncePerKey,
      });
      return response.status;
    };

    expect(await statusCode("192.0.2.1", "/api/session/status")).toBe(200);
    expect(await statusCode("192.0.2.1", "/api/session/status")).toBe(429);
    expect(await statusCode("192.0.2.2", "/api/session/status")).toBe(200);
    expect(await statusCode("192.0.2.1", "/api/session/sign-out")).toBe(200);
  });
});
