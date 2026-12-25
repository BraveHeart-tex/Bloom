import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { expect, onTestFinished, test } from "vitest";
import { apiClient } from "../api/client";
import { openLocalStore } from "../local";
import type { LocalStore } from "../local";
import { sessionFlow } from "./session-flow";

const accountA = "account-a";
const accountB = "account-b";

type Answer = () => Response | Promise<Response>;

const signedOut: Answer = () => Response.json({ state: "signed-out" });
const revoked: Answer = () => Response.json({ state: "revoked" });
const signedIn =
  (accountId: string): Answer =>
  () =>
    Response.json({ state: "signed-in", accountId, email: "a@example.test" });
const unreachable: Answer = () => Promise.reject(new TypeError("Load failed"));
const failing: Answer = () =>
  Response.json({ error: "internal" }, { status: 500 });

function device() {
  const storage = { indexedDB: new IDBFactory(), IDBKeyRange };
  const store = openLocalStore({ storage });
  onTestFinished(store.close);
  const server = { status: signedOut, signOut: signedOut };
  const network = { online: true };
  const steps: string[] = [];
  const flow = sessionFlow({
    store,
    api: apiClient(async (path) => {
      steps.push(path);
      return path === "/api/session/sign-out"
        ? server.signOut()
        : server.status();
    }),
    openPage: (path) => {
      steps.push(path);
    },
    isOnline: () => network.online,
  });
  return { store, server, network, steps, flow };
}

async function signInAs(store: LocalStore, accountId: string) {
  const started = await store.startSignIn();
  if (started.kind !== "started") {
    throw new Error(`sign-in did not start: ${started.kind}`);
  }
  const opened = await store.completeSignIn(started.attemptId, accountId);
  if (opened.kind !== "opened") {
    throw new Error(`sign-in did not complete: ${opened.kind}`);
  }
  onTestFinished(opened.account.close);
  return opened.account;
}

function heldAnswer(answer: Answer) {
  const asked = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  return {
    asked: asked.promise,
    deliver: () => {
      release.resolve(undefined);
    },
    answer: async () => {
      asked.resolve(undefined);
      await release.promise;
      return answer();
    },
  };
}

test("starting a sign-in sends the pending sign-out, then records an attempt and opens Google", async () => {
  const { store, server, steps, flow } = device();
  await signInAs(store, accountA);
  await store.signOut(accountA);
  let whileSending: unknown;
  server.signOut = async () => {
    whileSending = await store.readPendingAccess();
    return signedOut();
  };

  expect(await flow.startSignIn()).toEqual({ kind: "leaving" });

  expect(whileSending).toEqual({
    kind: "pending-access",
    attemptId: undefined,
    signOuts: [accountA],
  });
  expect(await store.readPendingAccess()).toEqual({
    kind: "pending-access",
    attemptId: expect.any(String) as string,
    signOuts: [],
  });
  expect(steps).toEqual(["/api/session/sign-out", "/api/auth/start"]);
});

test.each([
  {
    failure: "an unreachable server",
    answer: unreachable,
    kind: "unreachable",
  },
  { failure: "a server error", answer: failing, kind: "rejected" },
])(
  "starting a sign-in stays in the app when the pending sign-out meets $failure",
  async ({ answer, kind }) => {
    const { store, server, steps, flow } = device();
    await signInAs(store, accountA);
    await store.signOut(accountA);
    server.signOut = answer;

    expect(await flow.startSignIn()).toMatchObject({ kind });

    expect(steps).toEqual(["/api/session/sign-out"]);
    expect(await store.readPendingAccess()).toEqual({
      kind: "pending-access",
      attemptId: undefined,
      signOuts: [accountA],
    });
  },
);

test("a signed-in answer completes the current attempt once", async () => {
  const { store, server, flow } = device();
  await flow.startSignIn();
  server.status = signedIn(accountA);

  expect(await flow.refresh()).toMatchObject({
    kind: "signed-in",
    opening: { kind: "opened", account: { accountId: accountA } },
  });
  expect(store.openAccountId()).toBe(accountA);

  expect(await flow.refresh()).toEqual({ kind: "session", state: "valid" });
});

test("offline, starting a sign-in stays in the app and records no attempt", async () => {
  const { store, network, steps, flow } = device();
  network.online = false;

  expect(await flow.startSignIn()).toEqual({ kind: "unreachable" });

  expect(steps).toEqual([]);
  expect(await store.readPendingAccess()).toMatchObject({
    attemptId: undefined,
  });
});

test("A6.3: a signed-in answer without an attempt lifts no fence", async () => {
  const { store, server, flow } = device();
  await signInAs(store, accountA);
  await store.signOut(accountA);
  server.status = signedIn(accountA);

  expect(await flow.refresh()).toEqual({ kind: "session", state: "expired" });

  expect(await store.openMarkedAccount()).toEqual({ kind: "no-access" });
  expect(await store.openAccount(accountA)).toEqual({ kind: "fenced" });
});

test("A6.3: a signed-in answer requested before a sign-out and delivered after it lifts no fence", async () => {
  const { store, server, flow } = device();
  await signInAs(store, accountA);
  await flow.startSignIn();
  const held = heldAnswer(signedIn(accountA));
  server.status = held.answer;

  const refreshed = flow.refresh();
  await held.asked;
  await store.signOut(accountA);
  held.deliver();

  expect(await refreshed).toEqual({ kind: "session", state: "expired" });
  expect(await store.openAccount(accountA)).toEqual({ kind: "fenced" });
});

test("a late signed-in answer does not use an attempt that started after it was requested", async () => {
  const { store, server, flow } = device();
  const held = heldAnswer(signedIn(accountA));
  server.status = held.answer;

  const refreshed = flow.refresh();
  await held.asked;
  await store.startSignIn();
  held.deliver();

  expect(await refreshed).toEqual({ kind: "session", state: "expired" });
  expect(await store.openMarkedAccount()).toEqual({ kind: "no-access" });
});

test.each([
  { session: "an expired session", answer: signedOut, state: "expired" },
  { session: "an unreachable server", answer: unreachable, state: "unknown" },
])(
  "A6.2: with $session the marked account opens and commands commit",
  async ({ answer, state }) => {
    const { store, server, flow } = device();
    (await signInAs(store, accountA)).close();
    server.status = answer;

    const opened = await store.openMarkedAccount();
    expect(await flow.refresh()).toEqual({ kind: "session", state });

    if (opened.kind !== "opened") {
      throw new Error(`marked account did not open: ${opened.kind}`);
    }
    onTestFinished(opened.account.close);
    expect(
      await opened.account.recordPeriodStart({
        start: "2026-06-14",
      }),
    ).toMatchObject({ kind: "committed" });
  },
);

test("A6.2: an offline sign-out stays pending until the server acknowledges it, before any other request", async () => {
  const { store, server, steps, flow } = device();
  await signInAs(store, accountA);
  await store.signOut(accountA);
  const pending = { signOuts: [accountA] };

  for (const answer of [unreachable, failing]) {
    server.signOut = answer;
    expect(await flow.refresh()).toEqual({ kind: "session", state: "unknown" });
    expect(await store.readPendingAccess()).toMatchObject(pending);
  }
  expect(steps).toEqual(["/api/session/sign-out", "/api/session/sign-out"]);

  steps.length = 0;
  server.signOut = signedOut;
  await flow.refresh();

  expect(steps).toEqual(["/api/session/sign-out", "/api/session/status"]);
  expect(await store.readPendingAccess()).toMatchObject({ signOuts: [] });
});

test("a revoked answer ends access to the open account", async () => {
  const { store, server, flow } = device();
  await signInAs(store, accountA);
  server.status = revoked;

  expect(await flow.refresh()).toEqual({ kind: "revoked" });

  expect(store.openAccountId()).toBeUndefined();
  expect(await store.openMarkedAccount()).toEqual({ kind: "revoked" });
});

test("a late revoked answer never ends access to an account opened after it was requested", async () => {
  const { store, server, flow } = device();
  await signInAs(store, accountA);
  const held = heldAnswer(revoked);
  server.status = held.answer;

  const refreshed = flow.refresh();
  await held.asked;
  await signInAs(store, accountB);
  held.deliver();

  expect(await refreshed).toEqual({ kind: "session", state: "expired" });
  expect(store.openAccountId()).toBe(accountB);
  expect(await store.openAccount(accountA)).toEqual({ kind: "revoked" });
  expect(await store.openMarkedAccount()).toMatchObject({
    account: { accountId: accountB },
  });
});

test("a session for another account does not count as valid", async () => {
  const { store, server, flow } = device();
  await signInAs(store, accountA);
  server.status = signedIn(accountB);

  expect(await flow.refresh()).toEqual({ kind: "session", state: "expired" });
  expect(store.openAccountId()).toBe(accountA);
});

test.each([
  { network: "the server answers", answer: signedOut, pending: [] },
  {
    network: "the server is unreachable",
    answer: unreachable,
    pending: [accountA],
  },
])(
  "signing out ends access before the server is told, with $pending left pending when $network",
  async ({ answer, pending }) => {
    const { store, server, steps, flow } = device();
    await signInAs(store, accountA);
    let openWhileSending: string | undefined = accountA;
    server.signOut = () => {
      openWhileSending = store.openAccountId();
      return answer();
    };

    expect(await flow.signOut()).toEqual({ kind: "ended" });

    expect(openWhileSending).toBeUndefined();
    expect(steps).toEqual(["/api/session/sign-out"]);
    expect(await store.readPendingAccess()).toMatchObject({
      signOuts: pending,
    });
  },
);
