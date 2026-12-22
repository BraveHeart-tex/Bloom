import { Dexie } from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { openAccountDatabase, openControlDatabase } from "../databases";
import type { IndexedDbAccess } from "../databases";
import type { Migration } from "../migrations";
import { openLocalStore } from "../index";
import type { AccountSession, LocalStore, LocalStoreOptions } from "../index";

function letLiveQueryRunWithoutABrowserIndexedDb(): void {
  if (!("indexedDB" in globalThis)) {
    Object.assign(Dexie.dependencies, {
      indexedDB: new IDBFactory(),
      IDBKeyRange,
    });
  }
}

letLiveQueryRunWithoutABrowserIndexedDb();

export const testAccountId = "account-test-1";

export function freshStorage(): IndexedDbAccess {
  return { indexedDB: new IDBFactory(), IDBKeyRange };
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

export type StoreDump = Readonly<Record<string, readonly unknown[]>>;

export async function dumpAccountStores(
  storage: IndexedDbAccess,
  accountId: string,
  migrations?: readonly Migration[],
): Promise<StoreDump> {
  const db = openAccountDatabase(storage, accountId, { migrations });
  await db.open();
  try {
    const entries = await Promise.all(
      db.tables.map(
        async (table) => [table.name, await table.toArray()] as const,
      ),
    );
    return Object.fromEntries(entries);
  } finally {
    db.close();
  }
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

export function quotaExceeded(): never {
  throw new DOMException("injected quota failure", "QuotaExceededError");
}
