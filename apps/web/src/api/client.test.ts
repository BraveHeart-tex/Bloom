import { expect, test } from "vitest";
import { apiClient } from "./client";

function clientAnswering(respond: () => Promise<Response>) {
  const requests: Request[] = [];
  const client = apiClient((path, init) => {
    requests.push(new Request(new URL(path, "https://bloom.test"), init));
    return respond();
  });
  return { client, requests };
}

const json =
  (body: unknown, status = 200) =>
  () =>
    Promise.resolve(Response.json(body, { status }));

test("session status posts an empty JSON object and returns the parsed answer", async () => {
  const status = {
    state: "signed-in",
    accountId: "account-a",
    email: "a@example.test",
  };
  const { client, requests } = clientAnswering(json(status));

  expect(await client.sessionStatus()).toEqual({
    kind: "answered",
    value: status,
  });

  const [request] = requests;
  expect(request?.method).toBe("POST");
  expect(request?.url).toBe("https://bloom.test/api/session/status");
  expect(request?.headers.get("content-type")).toBe("application/json");
  expect(await request?.json()).toEqual({});
});

test.each([
  {
    answer: "a safe error code",
    respond: json({ error: "rate-limited" }, 429),
    result: { kind: "rejected", code: "rate-limited" },
  },
  {
    answer: "an unreachable server",
    respond: () => Promise.reject(new TypeError("Load failed")),
    result: { kind: "unreachable" },
  },
  {
    answer: "a response that fails its schema",
    respond: json({ state: "signed-in" }),
    result: { kind: "invalid-response" },
  },
  {
    answer: "an unknown error code",
    respond: json({ error: "teapot" }, 418),
    result: { kind: "invalid-response" },
  },
  {
    answer: "a body that is not JSON",
    respond: () =>
      Promise.resolve(new Response("<html></html>", { status: 502 })),
    result: { kind: "invalid-response" },
  },
])("returns a distinct result for $answer", async ({ respond, result }) => {
  const { client } = clientAnswering(respond);

  expect(await client.sessionStatus()).toEqual(result);
});

test("a sign-out is answered only by a signed-out state", async () => {
  const acknowledged = clientAnswering(json({ state: "signed-out" }));
  const other = clientAnswering(json({ state: "revoked" }));

  expect(await acknowledged.client.signOut()).toMatchObject({
    kind: "answered",
  });
  expect(acknowledged.requests[0]?.url).toBe(
    "https://bloom.test/api/session/sign-out",
  );
  expect(await other.client.signOut()).toEqual({ kind: "invalid-response" });
});
