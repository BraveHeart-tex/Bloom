import { describe, expect, onTestFinished, test } from "vitest";
import type { IndexedDbAccess } from "./databases";
import { openLocalStore } from "./index";
import {
  freshStorage,
  setControlAccessForTest,
  upgradeControlDatabaseForTest,
} from "./test-support/fake-indexeddb";

type AccessRow = readonly [accountId: string, signedOut: boolean];

async function storageWithAccess(
  rows: readonly AccessRow[],
): Promise<IndexedDbAccess> {
  const storage = freshStorage();
  for (const [accountId, signedOut] of rows) {
    await setControlAccessForTest(storage, accountId, signedOut);
  }
  return storage;
}

function openStore(storage: IndexedDbAccess) {
  const store = openLocalStore({ storage });
  onTestFinished(store.close);
  return store;
}

async function databaseNames(storage: IndexedDbAccess) {
  const databases = await storage.indexedDB.databases();
  return databases.map(({ name }) => name).sort();
}

function failOpening(storage: IndexedDbAccess, database: string): void {
  const { indexedDB } = storage;
  const open = indexedDB.open.bind(indexedDB);
  indexedDB.open = (name, version) => {
    if (name === database) {
      throw new DOMException("refused by the test", "UnknownError");
    }
    return open(name, version);
  };
}

describe("opening the account the offline-access marker names", () => {
  test("opens the one granted account among signed-out ones", async () => {
    const storage = await storageWithAccess([
      ["account-a", true],
      ["account-b", false],
      ["account-c", true],
    ]);

    const opened = await openStore(storage).openMarkedAccount();

    if (opened.kind !== "opened") {
      throw new Error(`marked account did not open: ${opened.kind}`);
    }
    onTestFinished(opened.account.close);
    expect(opened.account.accountId).toBe("account-b");
    expect(await opened.account.readPeriods()).toEqual({
      kind: "read",
      value: [],
    });
    expect(await databaseNames(storage)).toEqual([
      "bloom-account-account-b",
      "bloom-control",
    ]);
  });

  test.each<{ state: string; rows: readonly AccessRow[] }>([
    { state: "no row", rows: [] },
    {
      state: "only signed-out rows",
      rows: [
        ["account-a", true],
        ["account-b", true],
      ],
    },
    {
      state: "two granted rows",
      rows: [
        ["account-a", false],
        ["account-b", false],
      ],
    },
  ])(
    "returns no-access and opens no account database with $state",
    async ({ rows }) => {
      const storage = await storageWithAccess(rows);
      const opened: string[] = [];
      const { indexedDB } = storage;
      const open = indexedDB.open.bind(indexedDB);
      indexedDB.open = (name, version) => {
        opened.push(name);
        return open(name, version);
      };

      expect(await openStore(storage).openMarkedAccount()).toEqual({
        kind: "no-access",
      });

      expect(new Set(opened)).toEqual(new Set(["bloom-control"]));
      expect(await databaseNames(storage)).toEqual(["bloom-control"]);
    },
  );

  test("returns reload-required when the control database is newer", async () => {
    const storage = await storageWithAccess([["account-a", false]]);
    await upgradeControlDatabaseForTest(storage, {});

    expect(await openStore(storage).openMarkedAccount()).toEqual({
      kind: "reload-required",
    });

    expect(await databaseNames(storage)).toEqual(["bloom-control"]);
  });

  test.each(["bloom-control", "bloom-account-account-a"])(
    "returns storage-failed when %s does not open",
    async (database) => {
      const storage = await storageWithAccess([["account-a", false]]);
      failOpening(storage, database);

      expect(await openStore(storage).openMarkedAccount()).toEqual({
        kind: "storage-failed",
        code: "unavailable",
      });
    },
  );
});
