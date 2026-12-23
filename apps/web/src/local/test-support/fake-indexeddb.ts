import { Dexie } from "dexie";
import { forceCloseDatabase, IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { openAccountDatabase, openControlDatabase } from "../databases";
import type { IndexedDbAccess } from "../databases";
import type { Migration } from "../migrations";
import { openLocalStore } from "../index";
import type { AccountSession, LocalStore, LocalStoreOptions } from "../index";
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

export async function openNativeAccount(
  { indexedDB }: IndexedDbAccess,
  accountId: string,
  version?: number,
): Promise<IDBDatabase> {
  const names = (await indexedDB.databases()).map(({ name }) => name);
  const name = names.find((candidate) => candidate?.endsWith(accountId));
  if (name === undefined) {
    throw new Error(`no database exists for ${accountId}`);
  }
  return settled(indexedDB.open(name, version));
}

export async function nativeAccountSnapshot(
  storage: IndexedDbAccess,
  accountId: string,
): Promise<unknown> {
  const db = await openNativeAccount(storage, accountId);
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
    clock: localClock("2026-06-15", "12:00", "UTC"),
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

export async function setSignedOutFenceForTest(
  storage: IndexedDbAccess,
  accountId: string,
): Promise<void> {
  const control = openControlDatabase(storage);
  await control.access.put({ accountId, signedOut: true });
  control.close();
  const db = openAccountDatabase(storage, accountId);
  await db.transaction("rw", db.meta, async () => {
    const meta = await db.meta.get("account");
    if (meta !== undefined) {
      await db.meta.put({ ...meta, signedOut: true });
    }
  });
  db.close();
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
