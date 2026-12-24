import { createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { base64url } from "jose";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import worker from "../index";
import {
  disableAccount,
  migratedDatabase,
  seedAccount,
  sessionCount,
} from "../store/test-support/database";
import { browser, origin } from "../test-support/browser";
import { fakeGoogle } from "../test-support/fake-google";

const start = Date.UTC(2026, 0, 5, 12);
const minute = 60_000;
const day = 24 * 60 * minute;
const ada = { email: "ada@example.com", sub: "google-ada" };
const signInCookie = "__Host-bloom-sign-in";
const sessionCookie = "__Host-bloom-session";

let now = start;

function setClock(instant: number) {
  now = instant;
  vi.setSystemTime(instant);
}

let google: Awaited<ReturnType<typeof fakeGoogle>>;

beforeAll(async () => {
  google = await fakeGoogle(env.GOOGLE_CLIENT_ID);
});

beforeEach(async () => {
  google.reset();
  setClock(start);
  vi.spyOn(globalThis, "fetch").mockImplementation(google.fetch);
  await migratedDatabase();
  await seedAccount({ id: "account-ada", email: ada.email });
  await seedAccount({ id: "account-grace", email: "grace@example.com" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Client = ReturnType<typeof browser>;

async function begin(client: Client) {
  const response = await client.get("/api/auth/start");
  const location = new URL(response.headers.get("location") ?? "");
  const param = (name: string) => location.searchParams.get(name) ?? "";
  return { response, location, state: param("state"), nonce: param("nonce") };
}

async function signIn(
  client: Client,
  claims: Record<string, unknown> = ada,
  { forged = false }: { forged?: boolean } = {},
) {
  const { state, nonce } = await begin(client);
  await google.issue({ nonce, ...claims }, { nowSeconds: now / 1000, forged });
  return client.get(`/api/auth/callback?code=code-1&state=${state}`);
}

async function status(client: Client): Promise<unknown> {
  return (await client.post("/api/session/status")).json();
}

async function outcome(client: Client, response: Response) {
  return {
    status: response.status,
    location: response.headers.get("location"),
    cookies: client.cookies.size,
    sessions: await sessionCount(),
  };
}

const noSession = (failure: "refused" | "failed") => ({
  status: 303,
  location: `/?sign-in=${failure}`,
  cookies: 0,
  sessions: 0,
});

async function sweep() {
  await worker.scheduled(createScheduledController(), env);
}

describe("sign-in", () => {
  test("sends the browser to Google with PKCE, state and nonce", async () => {
    const { response, location, state, nonce } = await begin(browser());

    expect(response.status).toBe(303);
    expect(`${location.origin}${location.pathname}`).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(Object.fromEntries(location.searchParams)).toEqual({
      client_id: "bloom-test-client",
      redirect_uri: `${origin}/api/auth/callback`,
      response_type: "code",
      scope: "openid email",
      prompt: "select_account",
      state,
      nonce,
      code_challenge: expect.stringMatching(/^[\w-]{43}$/) as string,
      code_challenge_method: "S256",
    });
    expect(state).toMatch(/^[\w-]{43}$/);
    expect(nonce).not.toBe(state);
    expect(response.headers.get("set-cookie")).toMatch(
      /^__Host-bloom-sign-in=[^;]+; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600$/,
    );
  });

  test("gives an approved account a 7-day session on a fixed app route", async () => {
    const client = browser();

    const response = await signIn(client, { ...ada, email: "Ada@Example.com" });

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/");
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringMatching(/^__Host-bloom-sign-in=;.* Max-Age=0$/),
      expect.stringMatching(
        /^__Host-bloom-session=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800$/,
      ),
    ]);
    expect(await status(client)).toEqual({
      state: "signed-in",
      accountId: "account-ada",
      email: ada.email,
    });
  });

  test("proves the PKCE verifier it started with to Google", async () => {
    const client = browser();
    const { location, state, nonce } = await begin(client);
    await google.issue({ nonce, ...ada }, { nowSeconds: start / 1000 });

    await client.get(`/api/auth/callback?code=code-1&state=${state}`);

    const [exchange] = google.exchanges;
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(exchange?.get("code_verifier") ?? ""),
    );
    expect(base64url.encode(new Uint8Array(digest))).toBe(
      location.searchParams.get("code_challenge"),
    );
    expect(exchange?.get("client_secret")).toBe("bloom-test-secret");
    expect(exchange?.get("redirect_uri")).toBe(`${origin}/api/auth/callback`);
  });

  test.each([
    ["an address outside the allowlist", { email: "eve@example.com" }],
    ["a plus alias of an approved address", { email: "ada+x@example.com" }],
    ["an unverified address", { email_verified: false }],
  ])("refuses %s", async (_, claims) => {
    const client = browser();

    const response = await signIn(client, { ...ada, ...claims });

    expect(await outcome(client, response)).toEqual(noSession("refused"));
  });

  test("refuses a disabled account", async () => {
    await disableAccount("account-ada");
    const client = browser();

    expect(await outcome(client, await signIn(client))).toEqual(
      noSession("refused"),
    );
  });

  test("refuses a different Google subject for a bound address", async () => {
    const first = browser();
    await signIn(first);
    await first.post("/api/session/sign-out");
    const other = browser();

    const response = await signIn(other, { ...ada, sub: "google-other" });

    expect(await outcome(other, response)).toEqual(noSession("refused"));
  });

  test("refuses a Google subject already bound to another address", async () => {
    const first = browser();
    await signIn(first);
    await first.post("/api/session/sign-out");
    const other = browser();

    const response = await signIn(other, {
      ...ada,
      email: "grace@example.com",
    });

    expect(await outcome(other, response)).toEqual(noSession("refused"));
  });

  test.each([
    ["a wrong nonce", { nonce: "other" }],
    ["no nonce", { nonce: undefined }],
    ["another audience", { aud: "other-client" }],
    ["another issuer", { iss: "https://issuer.example" }],
    ["an expired token", { exp: start / 1000 - 1 }],
    ["no expiry", { exp: undefined }],
    ["no subject", { sub: undefined }],
  ])("creates no session for an ID token with %s", async (_, claims) => {
    const client = browser();

    const response = await signIn(client, { ...ada, ...claims });

    expect(google.exchanges).toHaveLength(1);
    expect(await outcome(client, response)).toEqual(noSession("failed"));
  });

  test("creates no session for an ID token Google did not sign", async () => {
    const client = browser();

    expect(
      await outcome(client, await signIn(client, ada, { forged: true })),
    ).toEqual(noSession("failed"));
  });

  test("creates no session when Google rejects the code and verifier", async () => {
    google.refuseCode();
    const client = browser();

    expect(await outcome(client, await signIn(client))).toEqual(
      noSession("failed"),
    );
  });

  test.each([
    ["a wrong state", () => "code=c&state=other"],
    ["no state", () => "code=c"],
    ["a repeated state", (state: string) => `code=c&state=x&state=${state}`],
    ["a Google error", (state: string) => `error=access_denied&state=${state}`],
  ])("never asks Google about a callback with %s", async (_, query) => {
    const client = browser();
    const { state } = await begin(client);

    const response = await client.get(`/api/auth/callback?${query(state)}`);

    expect(google.exchanges).toEqual([]);
    expect(await outcome(client, response)).toEqual(noSession("failed"));
  });

  test.each([
    ["no cookie", () => undefined],
    ["no PKCE verifier", (state: string) => `${state}.nonce.`],
  ])("never asks Google about a sign-in with %s", async (_, cookie) => {
    const client = browser();
    const { state } = await begin(client);
    const value = cookie(state);
    if (value === undefined) client.cookies.clear();
    else client.cookies.set(signInCookie, value);

    const response = await client.get(
      `/api/auth/callback?code=c&state=${state}`,
    );

    expect(google.exchanges).toEqual([]);
    expect(await outcome(client, response)).toEqual(noSession("failed"));
  });

  test("uses a started sign-in once", async () => {
    const client = browser();
    const { state, nonce } = await begin(client);
    await google.issue({ nonce, ...ada }, { nowSeconds: start / 1000 });
    const callback = `/api/auth/callback?code=code-1&state=${state}`;
    await client.get(callback);

    const replay = await client.get(callback);

    expect(replay.headers.get("location")).toBe("/?sign-in=failed");
    expect(google.exchanges).toHaveLength(1);
  });

  test("accepts no return address", async () => {
    const response = await browser().get(
      "/api/auth/start?return=https://evil.example",
    );

    expect(response.headers.get("location")).toBe("/?sign-in=failed");
  });

  test("replaces this browser's earlier session", async () => {
    const client = browser();
    await signIn(client);
    await signIn(client);

    expect(await sessionCount()).toBe(1);
  });
});

describe("sessions", () => {
  test("expire on the server after 7 days", async () => {
    const client = browser();
    await signIn(client);

    setClock(start + 7 * day - 1);
    const before = await status(client);
    setClock(start + 7 * day);
    const after = await status(client);

    expect(before).toMatchObject({ state: "signed-in" });
    expect(after).toEqual({ state: "signed-out" });
  });

  test("are swept once expired, and only then", async () => {
    await signIn(browser());
    setClock(start + day);
    await signIn(browser());

    setClock(start + 7 * day);
    await sweep();

    expect(await sessionCount()).toBe(1);
  });

  test("report an account whose access was removed", async () => {
    const client = browser();
    await signIn(client);
    await disableAccount("account-ada");

    expect(await status(client)).toEqual({ state: "revoked" });
  });

  test("sign-out revokes only the caller's session and repeats safely", async () => {
    const adaClient = browser();
    const graceClient = browser();
    await signIn(adaClient);
    await signIn(graceClient, {
      email: "grace@example.com",
      sub: "google-grace",
    });
    const stolen = adaClient.cookies.get(sessionCookie) ?? "";

    const first = await adaClient.post("/api/session/sign-out");
    const second = await adaClient.post("/api/session/sign-out");
    adaClient.cookies.set(sessionCookie, stolen);

    expect(await first.json()).toEqual({ state: "signed-out" });
    expect(second.status).toBe(200);
    expect(await status(adaClient)).toEqual({ state: "signed-out" });
    expect(await status(graceClient)).toMatchObject({
      accountId: "account-grace",
    });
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
      await signIn(client);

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
});
