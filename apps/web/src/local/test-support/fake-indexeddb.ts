import { Dexie } from "dexie";
import { forceCloseDatabase, IDBFactory, IDBKeyRange } from "fake-indexeddb";
import type { OngoingContraceptionContext } from "@bloom/domain";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { openAccountDatabase, openControlDatabase } from "../databases";
import type { IndexedDbAccess } from "../databases";
import type { Migration } from "../migrations";
import { openLocalStore } from "../index";
import type {
  AccountSession,
  CommandResult,
  LocalStore,
  LocalStoreOptions,
} from "../index";
import { testAccountId } from "./account-stores";
import type { StoreDump } from "./account-stores";

function letLiveQueryRunWithoutABrowserIndexedDb(): void {
  if (!("indexedDB" in globalThis)) {
    Object.assign(Dexie.dependencies, {
      indexedDB: new IDBFactory(),
      IDBKeyRange,
    });
  }
}

letLiveQueryRunWithoutABrowserIndexedDb();

export function freshStorage(): IndexedDbAccess {
  return { indexedDB: new IDBFactory(), IDBKeyRange };
}

interface ClosableStorage {
  readonly storage: IndexedDbAccess;
  readonly closeLatestConnection: () => Promise<void>;
}

export function storageTheBrowserCanClose(): ClosableStorage {
  const storage = freshStorage();
  const { indexedDB } = storage;
  const open = indexedDB.open.bind(indexedDB);
  let latest: IDBDatabase | undefined;
  indexedDB.open = (...args) => {
    const request = open(...args);
    request.addEventListener("success", () => {
      latest = request.result;
    });
    return request;
  };
  return {
    storage,
    async closeLatestConnection() {
      const connection = latest;
      if (connection === undefined) {
        throw new Error("no connection was opened");
      }
      const closed = Promise.withResolvers<undefined>();
      connection.addEventListener("close", () => {
        closed.resolve(undefined);
      });
      forceCloseDatabase(
        connection as unknown as Parameters<typeof forceCloseDatabase>[0],
      );
      await closed.promise;
    },
  };
}

function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("IndexedDB request failed"));
    };
  });
}

async function openNative(
  { indexedDB }: IndexedDbAccess,
  nameEnding: string,
  version?: number,
): Promise<IDBDatabase> {
  const names = (await indexedDB.databases()).map(({ name }) => name);
  const name = names.find((candidate) => candidate?.endsWith(nameEnding));
  if (name === undefined) {
    throw new Error(`no database exists for ${nameEnding}`);
  }
  return settled(indexedDB.open(name, version));
}

export function openNativeAccount(
  storage: IndexedDbAccess,
  accountId: string,
  version?: number,
): Promise<IDBDatabase> {
  return openNative(storage, accountId, version);
}

export function nativeAccountSnapshot(
  storage: IndexedDbAccess,
  accountId: string,
): Promise<unknown> {
  return nativeSnapshot(storage, accountId);
}

export function nativeControlSnapshot(
  storage: IndexedDbAccess,
): Promise<unknown> {
  return nativeSnapshot(storage, "control");
}

interface HeldAccountStores {
  readonly dump: () => Promise<StoreDump>;
  readonly restore: (dump: StoreDump) => Promise<void>;
  readonly close: () => void;
}

export async function holdAccountStores(
  storage: IndexedDbAccess,
  accountId: string,
): Promise<HeldAccountStores> {
  const db = await openNativeAccount(storage, accountId);
  const names = Array.from(db.objectStoreNames);
  return {
    async dump() {
      const entries = await Promise.all(
        names.map(async (name) => {
          const store = db.transaction(name, "readonly").objectStore(name);
          return [name, await settled<unknown[]>(store.getAll())] as const;
        }),
      );
      return Object.fromEntries(entries);
    },
    async restore(dump) {
      await Promise.all(
        names.map(async (name) => {
          const store = db.transaction(name, "readwrite").objectStore(name);
          await Promise.all([
            settled(store.clear()),
            ...(dump[name] ?? []).map((record) => settled(store.put(record))),
          ]);
        }),
      );
    },
    close() {
      db.close();
    },
  };
}

async function nativeSnapshot(
  storage: IndexedDbAccess,
  nameEnding: string,
): Promise<unknown> {
  const db = await openNative(storage, nameEnding);
  try {
    const names = Array.from(db.objectStoreNames);
    const transaction = db.transaction(names, "readonly");
    const stores = await Promise.all(
      names.map(async (name) => {
        const store = transaction.objectStore(name);
        return {
          name,
          indexes: Array.from(store.indexNames),
          records: await settled(store.getAll()),
        };
      }),
    );
    return { version: db.version, stores };
  } finally {
    db.close();
  }
}

export function sequentialIds(prefix = "period"): () => string {
  let next = 0;
  return () => {
    next += 1;
    return `${prefix}-${String(next)}`;
  };
}

export interface TestAccount {
  readonly storage: IndexedDbAccess;
  readonly store: LocalStore;
  readonly account: AccountSession;
  readonly close: () => void;
}

export async function openTestAccount(
  options: LocalStoreOptions & { readonly accountId?: string } = {},
): Promise<TestAccount> {
  const storage = options.storage ?? freshStorage();
  const store = openLocalStore({
    clock: localClock("2026-08-31", "12:00", "UTC"),
    newId: sequentialIds(),
    ...options,
    storage,
  });
  const opened = await store.openAccount(options.accountId ?? testAccountId);
  if (opened.kind !== "opened") {
    store.close();
    throw new Error(`test account did not open: ${opened.kind}`);
  }
  return {
    storage,
    store,
    account: opened.account,
    close() {
      opened.account.close();
      store.close();
    },
  };
}

export async function commitForTest(
  command: Promise<CommandResult<unknown>>,
): Promise<void> {
  const result = await command;
  if (result.kind !== "committed") {
    throw new Error(`test command did not commit: ${result.kind}`);
  }
}

export type PeriodDates = readonly [start: string, end?: string];

export async function recordPeriodForTest(
  account: AccountSession,
  [start, end]: PeriodDates,
): Promise<void> {
  const recorded = await account.recordPeriodStart({ start });
  if (recorded.kind !== "committed") throw new Error(recorded.kind);
  const { id, revision } = recorded.value;
  if (end !== undefined)
    await commitForTest(
      account.setPeriodEnd({ id, expectedRevision: revision, end }),
    );
}

export async function setControlAccessForTest(
  storage: IndexedDbAccess,
  accountId: string,
  signedOut: boolean,
): Promise<void> {
  const control = openControlDatabase(storage);
  await control.access.put({
    accountId,
    state: signedOut ? "signed-out" : "granted",
    version: (await control.access.count()) + 1,
    fenceCopyPending: false,
  });
  control.close();
}

export async function upgradeControlDatabaseForTest(
  storage: IndexedDbAccess,
  stores: Migration["stores"],
): Promise<void> {
  const control = openControlDatabase(storage);
  control.version(2).stores(stores);
  await control.open();
  control.close();
}

export async function storeContraceptionForTest(
  storage: IndexedDbAccess,
  context: OngoingContraceptionContext,
): Promise<void> {
  const db = openAccountDatabase(storage, testAccountId);
  await db.settings.put({ key: "contraception-context", context });
  db.close();
}

export async function setSignedOutFenceForTest(
  storage: IndexedDbAccess,
  accountId: string,
): Promise<void> {
  const store = openLocalStore({ storage });
  const result = await store.signOut(accountId);
  store.close();
  if (result.kind !== "ended") {
    throw new Error(`test account did not sign out: ${result.kind}`);
  }
}

export async function signInForTest(
  store: LocalStore,
  accountId: string,
): Promise<AccountSession> {
  const started = await store.startSignIn();
  if (started.kind !== "started") {
    throw new Error(`test sign-in did not start: ${started.kind}`);
  }
  const opened = await store.completeSignIn(started.attemptId, accountId);
  if (opened.kind !== "opened") {
    throw new Error(`test sign-in did not complete: ${opened.kind}`);
  }
  return opened.account;
}

export async function seedAccountStores(
  storage: IndexedDbAccess,
  accountId: string,
  stores: StoreDump,
  migrations: readonly Migration[],
): Promise<void> {
  const db = openAccountDatabase(storage, accountId, { migrations });
  try {
    await db.transaction("rw", db.tables, async () => {
      for (const [name, rows] of Object.entries(stores)) {
        await db.table(name).bulkAdd([...rows]);
      }
    });
  } finally {
    db.close();
  }
}
