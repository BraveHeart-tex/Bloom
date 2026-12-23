import { describe, expect, onTestFinished, test } from "vitest";
import { openLocalStore } from "./index";
import type { Migration } from "./migrations";
import { testAccountId } from "./test-support/account-stores";
import {
  freshStorage,
  nativeControlSnapshot,
  openTestAccount,
  setControlAccessForTest,
  setSignedOutFenceForTest,
  storageTheBrowserCanClose,
  upgradeControlDatabaseForTest,
} from "./test-support/fake-indexeddb";

const newerSchemas: readonly (readonly [string, Migration["stores"]])[] = [
  ["kept every store and index", {}],
  ["added an index", { access: "accountId, signedOut" }],
  ["removed a store", { access: null, grants: "accountId" }],
];

describe("a control database newer than the running code", () => {
  describe.each(newerSchemas)("when the newer version %s", (_, stores) => {
    test.each([
      { state: "signed-in", signedOut: false },
      { state: "signed-out", signedOut: true },
    ])(
      "opening a $state account returns reload-required, changes nothing and creates no account database",
      async ({ signedOut }) => {
        const storage = freshStorage();
        await setControlAccessForTest(storage, testAccountId, signedOut);
        await upgradeControlDatabaseForTest(storage, stores);
        const before = await nativeControlSnapshot(storage);
        const databases = await storage.indexedDB.databases();
        const reloads: string[] = [];
        const store = openLocalStore({
          storage,
          onReloadRequired: () => reloads.push("reload"),
        });
        onTestFinished(store.close);

        for (const attempt of ["first", "second"]) {
          expect(await store.openAccount(testAccountId), attempt).toEqual({
            kind: "reload-required",
          });
        }

        expect(await nativeControlSnapshot(storage)).toEqual(before);
        expect(await storage.indexedDB.databases()).toEqual(databases);
        expect(reloads).toEqual([]);
      },
    );

    test("a control connection the browser closed before the upgrade never reopens", async () => {
      const { storage, closeLatestConnection } = storageTheBrowserCanClose();
      await setSignedOutFenceForTest(storage, testAccountId);
      const store = openLocalStore({ storage });
      onTestFinished(store.close);
      expect(await store.openAccount(testAccountId)).toEqual({
        kind: "fenced",
      });
      await closeLatestConnection();
      await upgradeControlDatabaseForTest(storage, stores);
      const before = await nativeControlSnapshot(storage);

      expect(await store.openAccount(testAccountId)).toEqual({
        kind: "reload-required",
      });

      expect(await nativeControlSnapshot(storage)).toEqual(before);
    });

    test("an upgrade by another page signals reload once and refuses the next open, while the open session keeps working", async () => {
      const reloads: string[] = [];
      const { storage, store, account, close } = await openTestAccount({
        onReloadRequired: () => reloads.push("reload"),
      });
      onTestFinished(close);

      await upgradeControlDatabaseForTest(storage, stores);

      expect(reloads).toEqual(["reload"]);
      const before = await nativeControlSnapshot(storage);
      for (const accountId of [testAccountId, "account-other"]) {
        expect(await store.openAccount(accountId), accountId).toEqual({
          kind: "reload-required",
        });
      }
      expect(await nativeControlSnapshot(storage)).toEqual(before);
      expect(reloads).toEqual(["reload"]);
      expect(
        await account.recordPeriodStart({ start: "2026-06-14" }),
      ).toMatchObject({ kind: "committed" });
    });
  });

  test("a control connection the browser closed reopens when nothing was upgraded", async () => {
    const { storage, closeLatestConnection } = storageTheBrowserCanClose();
    await setSignedOutFenceForTest(storage, "account-fenced");
    const store = openLocalStore({ storage });
    onTestFinished(store.close);
    expect(await store.openAccount("account-fenced")).toEqual({
      kind: "fenced",
    });
    await closeLatestConnection();

    const opened = await store.openAccount(testAccountId);

    expect(opened.kind).toBe("opened");
    if (opened.kind === "opened") {
      opened.account.close();
    }
  });
});
