import { describe, expect, onTestFinished, test } from "vitest";
import * as fc from "fast-check";
import {
  dailyObservations,
  sexualEncounters,
} from "@bloom/domain/test-support/logging-records";
import { periods } from "@bloom/domain/test-support/periods";
import { accountMigrations } from "./migrations";
import type { Migration } from "./migrations";
import { v1 } from "./migrations/v1";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  freshStorage,
  nativeAccountSnapshot,
  openNativeAccount,
  openTestAccount,
  seedAccountStores,
  setSignedOutFenceForTest,
  storageTheBrowserCanClose,
} from "./test-support/fake-indexeddb";
import type { StoreDump } from "./test-support/account-stores";
import { openLocalStore } from "./index";
import {
  migrationFiles,
  migrationProblems,
  releasedFixtures,
  sha256,
} from "./test-support/migration-check";
import type { MigrationFiles } from "./test-support/migration-check";

const healthStores = ["periods", "dailyObservations", "encounters"] as const;

const touchEveryRecord: Migration = {
  version: 2,
  stores: {},
  async upgrade(transaction) {
    for (const name of healthStores) {
      await transaction.table(name).toCollection().modify({ migratedTo: 2 });
    }
  },
};

const schemaOnly: Migration = {
  version: 2,
  stores: {},
};

const failMidway: Migration = {
  version: 2,
  stores: {},
  async upgrade(transaction) {
    await transaction
      .table("periods")
      .toCollection()
      .modify({ start: "2000-01-01" });
    throw new Error("injected upgrade failure");
  },
};

function byKey(key: string) {
  return (a: object, b: object) => {
    const left = String((a as Record<string, unknown>)[key]);
    const right = String((b as Record<string, unknown>)[key]);
    return left < right ? -1 : left > right ? 1 : 0;
  };
}

const meta = {
  key: "account",
  owner: testAccountId,
  dataRevision: 3,
  datasetGeneration: 0,
  signedOut: false,
  accessVersion: 0,
};

const versionOneStores = () =>
  fc
    .record({
      periods: fc.array(periods(), { maxLength: 6 }),
      dailyObservations: fc.uniqueArray(dailyObservations(), {
        maxLength: 6,
        selector: (observation) => observation.date,
      }),
      encounters: fc.array(sexualEncounters(), { maxLength: 6 }),
    })
    .map((records): StoreDump =>
      structuredClone({
        periods: records.periods
          .map((period, index) => ({
            id: `period-${String(index + 1)}`,
            revision: 1,
            ...period,
          }))
          .sort(byKey("id")),
        dailyObservations: records.dailyObservations
          .map((observation) => ({ revision: 1, ...observation }))
          .sort(byKey("date")),
        encounters: records.encounters
          .map((encounter, index) => ({
            id: `encounter-${String(index + 1)}`,
            ...encounter,
          }))
          .sort(byKey("id")),
        meta: [meta],
      }),
    );

const examplePeriods = [
  { id: "period-1", revision: 1, start: "2026-05-01", end: "2026-05-05" },
  { id: "period-2", revision: 2, start: "2026-06-01" },
];

const exampleStores: StoreDump = {
  periods: examplePeriods,
  dailyObservations: [
    { date: "2026-05-02", revision: 1, flow: "light", mood: [] },
    { date: "2026-06-02", revision: 2 },
  ],
  encounters: [{ id: "encounter-1", date: "2026-05-20", ownOrgasm: "unsure" }],
  meta: [meta],
};

async function releasedFiles(
  overrides: MigrationFiles = {},
  omit: readonly string[] = [],
): Promise<MigrationFiles> {
  const source = migrationFiles["v1.ts"] ?? "";
  const files: Record<string, string> = {
    "v1.ts": source,
    "fixtures/v1.json": JSON.stringify({ version: 1, stores: exampleStores }),
    "released.json": JSON.stringify([
      { version: 1, sha256: await sha256(source) },
    ]),
    ...overrides,
  };
  return Object.fromEntries(
    Object.entries(files).filter(([path]) => !omit.includes(path)),
  );
}

describe("account schema check", () => {
  test("the declared and released account migrations pass", async () => {
    const versions = accountMigrations.map(({ version }) => version);

    expect(await migrationProblems(versions, migrationFiles)).toEqual([]);
  });

  test.each([
    { versions: [1, 1], problem: "version 1 must be greater than version 1" },
    { versions: [2, 1], problem: "version 1 must be greater than version 2" },
    { versions: [0], problem: "version 0 must be a positive integer" },
  ])(
    "declaring $versions fails with: $problem",
    async ({ versions, problem }) => {
      const unreleased = { "released.json": "[]" };

      expect(await migrationProblems(versions, unreleased)).toEqual([problem]);
    },
  );

  test("a released version with its fixture and unchanged migration passes", async () => {
    expect(await migrationProblems([1, 2], await releasedFiles())).toEqual([]);
  });

  test("a released version without a fixture fails", async () => {
    const files = await releasedFiles({}, ["fixtures/v1.json"]);

    expect(await migrationProblems([1], files)).toEqual([
      "released version 1 has no fixture fixtures/v1.json",
    ]);
  });

  test("a released migration whose content changed fails", async () => {
    const files = await releasedFiles();
    const changed = { ...files, "v1.ts": `${files["v1.ts"] ?? ""}\n` };

    expect(await migrationProblems([1], changed)).toEqual([
      expect.stringMatching(
        /^released migration v1\.ts differs from its recorded sha256 [0-9a-f]{64} \(now [0-9a-f]{64}\); a released migration never changes$/,
      ),
    ]);
  });

  test.each([
    { line: 'import { rewrite } from "./helpers";', specifier: "./helpers" },
    { line: 'export { rewrite } from "./helpers";', specifier: "./helpers" },
    { line: 'import "./side-effect";', specifier: "./side-effect" },
    { line: 'const m = import("./lazy");', specifier: "./lazy" },
  ])(
    "a released migration that imports a value fails: $line",
    async ({ line, specifier }) => {
      const source = `${line}\n${migrationFiles["v1.ts"] ?? ""}`;
      const files = await releasedFiles({
        "v1.ts": source,
        "released.json": JSON.stringify([
          { version: 1, sha256: await sha256(source) },
        ]),
      });

      expect(await migrationProblems([1], files)).toEqual([
        `released migration v1.ts imports ${specifier}; a released migration is self-contained and imports only types`,
      ]);
    },
  );

  test("a release that skips the oldest declared version fails", async () => {
    expect(await migrationProblems([1, 2], await releasedFiles())).toEqual([]);
    const files = await releasedFiles({
      "released.json": JSON.stringify([
        { version: 2, sha256: await sha256(migrationFiles["v1.ts"] ?? "") },
      ]),
    });

    expect(await migrationProblems([1, 2], files)).toContain(
      "released version 2 must be declared version 1, the oldest declared versions are released first",
    );
  });
});

describe("account upgrades over fake IndexedDB", () => {
  test("a v2 migration over any v1 data keeps every date string and every omitted or explicit value", async () => {
    await fc.assert(
      fc.property(versionOneStores(), async (stores) => {
        const storage = freshStorage();
        await seedAccountStores(storage, testAccountId, stores, [v1]);
        const before = await dumpAccountStores(storage, testAccountId, [v1]);
        const migrations = [v1, touchEveryRecord];
        const store = openLocalStore({ storage, migrations });
        const opened = await store.openAccount(testAccountId);
        expect(opened.kind).toBe("opened");
        if (opened.kind === "opened") {
          opened.account.close();
        }
        store.close();

        const after = await dumpAccountStores(
          storage,
          testAccountId,
          migrations,
        );
        for (const name of healthStores) {
          expect(after[name]).toStrictEqual(
            (stores[name] ?? []).map((record) => ({
              ...(record as object),
              migratedTo: 2,
            })),
          );
        }
        const untouched = Object.keys(before).filter(
          (name) => !(healthStores as readonly string[]).includes(name),
        );
        for (const name of untouched) {
          expect(after[name], name).toStrictEqual(before[name]);
        }
      }),
      { numRuns: 30 },
    );
  });

  test("an upgrade from v1 to v2 keeps every record and the data revision", async () => {
    const storage = freshStorage();
    await seedAccountStores(storage, testAccountId, exampleStores, [v1]);
    const before = await dumpAccountStores(storage, testAccountId, [v1]);
    const migrations = [v1, schemaOnly];
    const store = openLocalStore({ storage, migrations });

    const opened = await store.openAccount(testAccountId);
    expect(opened.kind).toBe("opened");
    if (opened.kind === "opened") {
      opened.account.close();
    }
    store.close();

    const after = await dumpAccountStores(storage, testAccountId, migrations);
    expect(after).toStrictEqual(before);
    expect(after.meta).toStrictEqual([meta]);
  });

  test("an upgrade that throws midway reports migration-failed and leaves the v1 data readable and unchanged", async () => {
    const storage = freshStorage();
    await seedAccountStores(storage, testAccountId, exampleStores, [v1]);
    const before = await dumpAccountStores(storage, testAccountId, [v1]);
    const store = openLocalStore({ storage, migrations: [v1, failMidway] });

    expect(await store.openAccount(testAccountId)).toEqual({
      kind: "migration-failed",
    });
    store.close();

    expect(await dumpAccountStores(storage, testAccountId, [v1])).toStrictEqual(
      before,
    );
    const reopened = await openTestAccount({ storage });
    expect(await reopened.account.readPeriods()).toEqual({
      kind: "read",
      value: examplePeriods,
    });
    reopened.close();
  });

  test("an upgrade closes the account an older version holds open, signals reload once and never lets it reopen", async () => {
    const reloads: string[] = [];
    const old = await openTestAccount({
      onReloadRequired: () => reloads.push("reload"),
    });
    onTestFinished(old.close);
    await commitForTest(old.account.recordPeriodStart({ start: "2026-06-14" }));
    const { storage } = old;
    const before = await dumpAccountStores(storage, testAccountId);
    const migrations = [...accountMigrations, schemaOnly];

    const upgraded = await openTestAccount({ storage, migrations });
    onTestFinished(upgraded.close);

    expect(reloads).toEqual(["reload"]);
    expect(
      await old.account.recordPeriodStart({ start: "2026-07-20" }),
    ).toEqual({ kind: "storage-failed", code: "unavailable" });
    expect(await dumpAccountStores(storage, testAccountId, migrations)).toEqual(
      before,
    );
  });

  test("every released fixture opens at the current version with its records intact", async () => {
    for (const fixture of releasedFixtures(migrationFiles)) {
      const storage = freshStorage();
      await seedAccountStores(
        storage,
        testAccountId,
        fixture.stores,
        accountMigrations.filter(({ version }) => version <= fixture.version),
      );

      const after = await dumpAccountStores(storage, testAccountId);
      for (const [name, records] of Object.entries(fixture.stores)) {
        for (const record of records) {
          expect(
            after[name],
            `fixture v${String(fixture.version)} ${name}`,
          ).toContainEqual(expect.objectContaining(record) as unknown);
        }
      }
    }
  });
});

const newerSchemas: readonly (readonly [string, Migration["stores"]])[] = [
  ["kept every store and index", {}],
  ["removed an index", { periods: "id" }],
  ["removed a store", { historyGaps: null }],
];

describe("an account database newer than the running code", () => {
  test.each(newerSchemas)(
    "opening it returns reload-required and changes nothing when the newer version %s",
    async (_, stores) => {
      const storage = freshStorage();
      const newer = [v1, { version: 2, stores }];
      await seedAccountStores(storage, testAccountId, exampleStores, newer);
      const before = await nativeAccountSnapshot(storage, testAccountId);
      const reloads: string[] = [];
      const store = openLocalStore({
        storage,
        migrations: [v1],
        onReloadRequired: () => reloads.push("reload"),
      });
      onTestFinished(store.close);

      expect(await store.openAccount(testAccountId)).toEqual({
        kind: "reload-required",
      });

      expect(await nativeAccountSnapshot(storage, testAccountId)).toEqual(
        before,
      );
      expect(reloads).toEqual([]);
    },
  );

  test("opening it signed out still returns fenced", async () => {
    const storage = freshStorage();
    await seedAccountStores(storage, testAccountId, exampleStores, [v1]);
    await setSignedOutFenceForTest(storage, testAccountId);
    await dumpAccountStores(storage, testAccountId, [v1, schemaOnly]);
    const store = openLocalStore({ storage, migrations: [v1] });
    onTestFinished(store.close);

    expect(await store.openAccount(testAccountId)).toEqual({ kind: "fenced" });
  });

  test("a native version Dexie raised within the declared version still opens", async () => {
    const storage = freshStorage();
    const migrations = [v1, schemaOnly];
    await seedAccountStores(storage, testAccountId, exampleStores, migrations);
    (await openNativeAccount(storage, testAccountId, 21)).close();

    const { account, close } = await openTestAccount({ storage, migrations });
    onTestFinished(close);

    expect(await account.readPeriods()).toEqual({
      kind: "read",
      value: examplePeriods,
    });
  });

  test.each(newerSchemas)(
    "a session the browser closed signals reload once and changes nothing when the upgrade since %s",
    async (_, stores) => {
      const { storage, closeLatestConnection } = storageTheBrowserCanClose();
      const reloads: string[] = [];
      const { account, close } = await openTestAccount({
        storage,
        migrations: [v1],
        onReloadRequired: () => reloads.push("reload"),
      });
      onTestFinished(close);
      await commitForTest(account.recordPeriodStart({ start: "2026-06-14" }));
      await closeLatestConnection();
      await dumpAccountStores(storage, testAccountId, [
        v1,
        { version: 2, stores },
      ]);
      const before = await nativeAccountSnapshot(storage, testAccountId);
      expect(reloads).toEqual([]);

      for (const start of ["2026-07-20", "2026-08-20"]) {
        expect(await account.recordPeriodStart({ start })).toEqual({
          kind: "storage-failed",
          code: "unavailable",
        });
      }

      expect(reloads).toEqual(["reload"]);
      expect(await nativeAccountSnapshot(storage, testAccountId)).toEqual(
        before,
      );
    },
  );

  test("a session the browser closed reopens on its next command when nothing was upgraded", async () => {
    const { storage, closeLatestConnection } = storageTheBrowserCanClose();
    const { account, close } = await openTestAccount({ storage });
    onTestFinished(close);
    await closeLatestConnection();

    expect(
      await account.recordPeriodStart({ start: "2026-06-14" }),
    ).toMatchObject({ kind: "committed" });
  });
});
