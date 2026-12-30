import { describe, expect, onTestFinished, test } from "vitest";
import type { IndexedDbAccess } from "./databases";
import { openLocalStore } from "./index";
import type { AccountSession, LocalStore, LocalStoreOptions } from "./index";
import { dumpAccountStores } from "./test-support/account-stores";
import {
  commitForTest,
  freshStorage,
  nativeControlSnapshot,
  signInForTest,
} from "./test-support/fake-indexeddb";

const accountA = "account-a";
const accountB = "account-b";

function openStore(options: LocalStoreOptions): LocalStore {
  const store = openLocalStore(options);
  onTestFinished(store.close);
  return store;
}

async function signIn(
  storage: IndexedDbAccess,
  accountId: string,
  options: LocalStoreOptions = {},
): Promise<{ store: LocalStore; account: AccountSession }> {
  const store = openStore({ ...options, storage });
  const account = await signInForTest(store, accountId);
  onTestFinished(account.close);
  return { store, account };
}

async function startAttempt(store: LocalStore): Promise<string> {
  const started = await store.startSignIn();
  if (started.kind !== "started") {
    throw new Error(`sign-in did not start: ${started.kind}`);
  }
  return started.attemptId;
}

async function controlRecords(storage: IndexedDbAccess) {
  const { stores } = (await nativeControlSnapshot(storage)) as {
    stores: readonly { name: string; records: readonly unknown[] }[];
  };
  return Object.fromEntries(
    stores.map(({ name, records }) => [name, records] as const),
  );
}

async function fenceCopies(storage: IndexedDbAccess, accountId: string) {
  const { access = [] } = await controlRecords(storage);
  const { meta = [] } = await dumpAccountStores(storage, accountId);
  const row = (access as { accountId: string; state: string }[]).find(
    (candidate) => candidate.accountId === accountId,
  );
  return {
    control: row?.state,
    account: (meta[0] as { signedOut: boolean } | undefined)?.signedOut,
  };
}

function atStep(target: number, action: () => Promise<void> | void) {
  let step = 0;
  return {
    reached: () => step >= target,
    probes: {
      betweenAccessSteps: async () => {
        step += 1;
        if (step === target) {
          await action();
        }
      },
    },
  };
}

function stop(): never {
  throw new Error("the page stopped here");
}

describe("signing out", () => {
  test("fences every command and query and the next open, and keeps the records", async () => {
    const storage = freshStorage();
    const { store, account } = await signIn(storage, accountA);
    const other = openStore({ storage });
    const recorded = await account.recordPeriodStart({ start: "2026-06-01" });
    if (recorded.kind !== "committed") {
      throw new Error(`period was not recorded: ${recorded.kind}`);
    }
    const { id } = recorded.value;
    const before = await dumpAccountStores(storage, accountA);

    expect(await other.signOut(accountA)).toEqual({ kind: "ended" });

    const refused = await Promise.all([
      account.recordPeriodStart({ start: "2026-07-01" }),
      account.setPeriodEnd({ id, expectedRevision: 1, end: "2026-06-04" }),
      account.clearPeriodEnd({ id, expectedRevision: 1 }),
      account.correctPeriodDates({
        id,
        expectedRevision: 1,
        start: "2026-06-02",
      }),
      account.deletePeriod({ id, expectedRevision: 1 }),
      account.setSexualActivityVisibility({ enabled: true }),
      account.addEncounter({ date: "2026-06-01" }),
      account.readPeriods(),
      account.readStatus(),
    ]);
    expect(refused).toEqual(refused.map(() => ({ kind: "fenced" })));
    expect(await store.openAccount(accountA)).toEqual({ kind: "fenced" });
    expect(await store.openMarkedAccount()).toEqual({ kind: "no-access" });
    const after = await dumpAccountStores(storage, accountA);
    expect({ ...after, meta: [] }).toEqual({ ...before, meta: [] });
    expect((await controlRecords(storage)).pendingSignOut).toEqual([
      { accountId: accountA },
    ]);
  });

  test("tells every open store once that access ended", async () => {
    const storage = freshStorage();
    const ended: string[] = [];
    const heard = Promise.withResolvers<undefined>();
    const { store } = await signIn(storage, accountA, {
      onAccessEnded: () => ended.push("signing out"),
    });
    await signIn(storage, accountA, {
      onAccessEnded: () => {
        ended.push("other");
        heard.resolve(undefined);
      },
    });

    await store.signOut(accountA);
    await heard.promise;

    expect(ended.toSorted()).toEqual(["other", "signing out"]);
  });

  test("a session opened before the sign-out stays fenced after a new sign-in", async () => {
    const storage = freshStorage();
    const { account: stale } = await signIn(storage, accountA);
    const { store } = await signIn(storage, accountA);
    await store.signOut(accountA);

    const account = await signInForTest(store, accountA);
    onTestFinished(account.close);

    expect(await stale.recordPeriodStart({ start: "2026-06-01" })).toEqual({
      kind: "fenced",
    });
    expect(
      await account.recordPeriodStart({ start: "2026-06-01" }),
    ).toMatchObject({ kind: "committed" });
  });
});

describe("completing a sign-in", () => {
  test("opens the account and uses up the attempt", async () => {
    const storage = freshStorage();
    const store = openStore({ storage });
    const attemptId = await startAttempt(store);

    const opened = await store.completeSignIn(attemptId, accountA);

    if (opened.kind !== "opened") {
      throw new Error(`account did not open: ${opened.kind}`);
    }
    onTestFinished(opened.account.close);
    expect(opened.account.accountId).toBe(accountA);
    expect((await controlRecords(storage)).signInAttempt).toEqual([]);
    const reopened = await openStore({ storage }).openMarkedAccount();
    expect(reopened.kind).toBe("opened");
    if (reopened.kind === "opened") {
      reopened.account.close();
    }
  });

  test.each<{
    state: string;
    prepare: (store: LocalStore) => Promise<string>;
  }>([
    {
      state: "missing",
      prepare: async (store) => {
        await store.openMarkedAccount();
        return "never-started";
      },
    },
    {
      state: "replaced",
      prepare: async (store) => {
        const replaced = await startAttempt(store);
        await startAttempt(store);
        return replaced;
      },
    },
    {
      state: "used",
      prepare: async (store) => {
        const used = await startAttempt(store);
        const opened = await store.completeSignIn(used, accountB);
        if (opened.kind === "opened") {
          opened.account.close();
        }
        return used;
      },
    },
    {
      state: "cancelled",
      prepare: async (store) => {
        const cancelled = await startAttempt(store);
        await store.signOut(accountB);
        return cancelled;
      },
    },
  ])("changes nothing with a $state attempt", async ({ prepare }) => {
    const storage = freshStorage();
    const store = openStore({ storage });
    const attemptId = await prepare(store);
    const before = await nativeControlSnapshot(storage);
    const databases = await storage.indexedDB.databases();

    expect(await store.completeSignIn(attemptId, accountA)).toEqual({
      kind: "attempt-not-current",
    });

    expect(await nativeControlSnapshot(storage)).toEqual(before);
    expect(await storage.indexedDB.databases()).toEqual(databases);
    expect(await store.openMarkedAccount()).not.toMatchObject({
      account: { accountId: accountA },
    });
  });

  test("a sign-out at any step leaves both fence copies set", async () => {
    const copies: Awaited<ReturnType<typeof fenceCopies>>[] = [];
    const opened: string[] = [];
    for (let step = 1, reached = true; reached; step += 1) {
      const storage = freshStorage();
      const other = openStore({ storage });
      (await signInForTest(other, accountA)).close();
      await other.signOut(accountA);
      (await signInForTest(other, accountB)).close();
      const interleaved = atStep(step, async () => {
        await other.signOut(accountA);
      });
      const store = openStore({ storage, probes: interleaved.probes });
      const attemptId = await startAttempt(store);

      const completed = await store.completeSignIn(attemptId, accountA);

      if (completed.kind === "opened") {
        completed.account.close();
        opened.push(`step ${String(step)}`);
      }
      reached = interleaved.reached();
      if (reached) {
        copies.push(await fenceCopies(storage, accountA));
      }
    }

    const stepsInACompletion = 5;
    expect(copies).toEqual(
      Array(stepsInACompletion).fill({ control: "signed-out", account: true }),
    );
    expect(opened).toEqual([`step ${String(stepsInACompletion + 1)}`]);
  });

  test("a sign-in that completes during an earlier sign-out keeps its access", async () => {
    const storage = freshStorage();
    const other = openStore({ storage });
    const signedIn: AccountSession[] = [];
    const interleaved = atStep(1, async () => {
      signedIn.push(await signInForTest(other, accountA));
    });
    const { store } = await signIn(storage, accountA);
    store.close();

    await openStore({ storage, probes: interleaved.probes }).signOut(accountA);

    expect(
      await signedIn[0]?.recordPeriodStart({ start: "2026-06-01" }),
    ).toMatchObject({ kind: "committed" });
    signedIn[0]?.close();
  });

  test("as a second account fences the first everywhere before the second opens", async () => {
    const storage = freshStorage();
    const heard = Promise.withResolvers<undefined>();
    const { account: first } = await signIn(storage, accountA, {
      onAccessEnded: () => {
        heard.resolve(undefined);
      },
    });
    await commitForTest(first.recordPeriodStart({ start: "2026-06-01" }));
    const events: string[] = [];
    const { indexedDB } = storage;
    const open = indexedDB.open.bind(indexedDB);
    const store = openStore({
      storage: {
        ...storage,
        indexedDB: Object.assign(Object.create(indexedDB) as IDBFactory, {
          open: (name: string, version?: number) => {
            events.push(`open ${name}`);
            return open(name, version);
          },
        }),
      },
      probes: {
        betweenAccessSteps: async () => {
          const { account } = await fenceCopies(storage, accountA);
          events.push(`first fenced: ${String(account)}`);
        },
      },
    });

    const second = await signInForTest(store, accountB);
    onTestFinished(second.close);
    await heard.promise;

    const secondOpens = events.lastIndexOf(`open bloom-account-${accountB}`);
    expect(events.slice(0, secondOpens)).toContain("first fenced: true");
    expect(events.slice(secondOpens)).not.toContain("first fenced: false");
    expect(await first.readPeriods()).toEqual({ kind: "fenced" });
    expect(await second.readPeriods()).toEqual({ kind: "read", value: [] });
    expect(await fenceCopies(storage, accountA)).toEqual({
      control: "signed-out",
      account: true,
    });
    expect((await controlRecords(storage)).pendingSignOut).toEqual([]);
  });

  test("opens an account whose control database was lost while its copy was fenced", async () => {
    const storage = freshStorage();
    const { store, account } = await signIn(storage, accountA);
    await store.signOut(accountA);
    account.close();
    store.close();
    const deleted = Promise.withResolvers<undefined>();
    storage.indexedDB.deleteDatabase("bloom-control").onsuccess = () => {
      deleted.resolve(undefined);
    };
    await deleted.promise;

    const { account: reopened } = await signIn(storage, accountA);

    expect(await reopened.readPeriods()).toEqual({ kind: "read", value: [] });
  });
});

describe("revoking access", () => {
  test("keeps the records and reopens as revoked until that account signs in", async () => {
    const storage = freshStorage();
    const { store, account } = await signIn(storage, accountA);
    await commitForTest(account.recordPeriodStart({ start: "2026-06-01" }));
    const before = await account.readPeriods();

    expect(await store.revoke(accountA)).toEqual({ kind: "ended" });

    expect(await account.readPeriods()).toEqual({ kind: "fenced" });
    const restarted = openStore({ storage });
    expect(await restarted.openMarkedAccount()).toEqual({ kind: "revoked" });
    (await signInForTest(restarted, accountB)).close();
    expect(await restarted.openAccount(accountA)).toEqual({ kind: "revoked" });
    await restarted.signOut(accountA);
    expect(await restarted.openAccount(accountA)).toEqual({ kind: "revoked" });

    const reapproved = await signInForTest(restarted, accountA);
    onTestFinished(reapproved.close);
    expect(await reapproved.readPeriods()).toEqual(before);
  });

  test("a later sign-out of another account starts at sign-in, not revoked", async () => {
    const storage = freshStorage();
    const { store } = await signIn(storage, accountA);
    await store.revoke(accountA);
    (await signInForTest(store, accountB)).close();
    await store.signOut(accountB);

    expect(await openStore({ storage }).openMarkedAccount()).toEqual({
      kind: "no-access",
    });
  });
});

describe("a stop between the two fence writes", () => {
  test.each([
    { command: "signOut", state: "signed-out", start: "no-access" },
    { command: "revoke", state: "revoked", start: "revoked" },
  ] as const)(
    "after $command never leaves the account open, and the next start finishes the write",
    async ({ command, state, start }) => {
      const storage = freshStorage();
      const { store, account } = await signIn(storage, accountA);
      account.close();
      store.close();
      const stopped = openStore({ storage, probes: atStep(1, stop).probes });

      expect(await stopped[command](accountA)).toMatchObject({
        kind: "storage-failed",
      });

      expect(await fenceCopies(storage, accountA)).toEqual({
        control: state,
        account: false,
      });
      const restarted = openStore({ storage });
      expect(await restarted.openAccount(accountA)).not.toMatchObject({
        kind: "opened",
      });
      expect(await restarted.openMarkedAccount()).toEqual({ kind: start });
      expect(await fenceCopies(storage, accountA)).toEqual({
        control: state,
        account: true,
      });
    },
  );

  test("fences an edit in the tab that stopped before checking its revision", async () => {
    const storage = freshStorage();
    const { store, account } = await signIn(storage, accountA, {
      probes: atStep(4, stop).probes,
    });
    const recorded = await account.recordPeriodStart({ start: "2026-06-01" });
    if (recorded.kind !== "committed") {
      throw new Error(`period was not recorded: ${recorded.kind}`);
    }
    await store.signOut(accountA);
    expect((await fenceCopies(storage, accountA)).account).toBe(false);

    expect(
      await account.setPeriodEnd({
        id: recorded.value.id,
        expectedRevision: 9,
        end: "2026-06-04",
      }),
    ).toEqual({ kind: "fenced" });
  });

  test("while switching accounts opens only the second at the next start", async () => {
    const storage = freshStorage();
    const { store, account } = await signIn(storage, accountA);
    account.close();
    store.close();
    const stopped = openStore({ storage, probes: atStep(2, stop).probes });
    const attemptId = await startAttempt(stopped);
    expect(await stopped.completeSignIn(attemptId, accountB)).toMatchObject({
      kind: "storage-failed",
    });
    expect((await fenceCopies(storage, accountA)).account).toBe(false);

    const opened = await openStore({ storage }).openMarkedAccount();

    expect(opened).toMatchObject({ account: { accountId: accountB } });
    if (opened.kind === "opened") {
      opened.account.close();
    }
    expect((await fenceCopies(storage, accountA)).account).toBe(true);
  });
});
