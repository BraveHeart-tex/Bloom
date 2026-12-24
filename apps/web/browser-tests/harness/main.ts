import { openLocalStore } from "../../src/local";
import type { AccountSession, LocalStoreOptions } from "../../src/local";
import { openControlDatabase } from "../../src/local/databases";
import { accountMigrations } from "../../src/local/migrations";
import type { Migration } from "../../src/local/migrations";
import {
  dumpAccountStores,
  quotaExceeded,
  testAccountId,
} from "../../src/local/test-support/account-stores";
import type { StoreDump } from "../../src/local/test-support/account-stores";

const nextVersion =
  Math.max(...accountMigrations.map(({ version }) => version)) + 1;

const nextMigrations: readonly Migration[] = [
  ...accountMigrations,
  { version: nextVersion, stores: {} },
];

async function openAccount(
  options: LocalStoreOptions = {},
): Promise<AccountSession> {
  const opened = await openLocalStore(options).openAccount(testAccountId);
  if (opened.kind !== "opened") {
    throw new Error(`test account did not open: ${opened.kind}`);
  }
  return opened.account;
}

async function openMarkedTestAccount(): Promise<AccountSession> {
  const control = openControlDatabase({ indexedDB, IDBKeyRange });
  await control.access.put({ accountId: testAccountId, signedOut: false });
  control.close();
  return openAccount();
}

function dumpStores(migrations?: readonly Migration[]): Promise<StoreDump> {
  return dumpAccountStores(
    { indexedDB: globalThis.indexedDB, IDBKeyRange: globalThis.IDBKeyRange },
    testAccountId,
    migrations,
  );
}

function abortTransactionOnSecondWrite(): void {
  const native = Object.getOwnPropertyDescriptor(
    IDBObjectStore.prototype,
    "put",
  )?.value as IDBObjectStore["put"];
  let writes = 0;
  IDBObjectStore.prototype.put = function (...args) {
    writes += 1;
    if (writes === 2) {
      IDBObjectStore.prototype.put = native;
      this.transaction.abort();
    }
    return native.apply(this, args);
  };
}

const localHarness = {
  openAccount,
  openMarkedTestAccount,
  dumpStores,
  nextMigrations,
  abortTransactionOnSecondWrite,
  quotaExceeded,
};

declare global {
  interface Window {
    localHarness: typeof localHarness;
    bothValidated: () => Promise<void>;
  }
}

window.localHarness = localHarness;
