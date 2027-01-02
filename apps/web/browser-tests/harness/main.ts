import { parseCalendarDate } from "@bloom/domain";
import { openLocalStore } from "../../src/local";
import type { AccountSession, LocalStoreOptions } from "../../src/local";
import { accountMigrations } from "../../src/local/migrations";
import type { Migration } from "../../src/local/migrations";
import {
  dumpAccountStores,
  quotaExceeded,
  testAccountId,
} from "../../src/local/test-support/account-stores";
import type { StoreDump } from "../../src/local/test-support/account-stores";
import { showMovingPart } from "./moving-part";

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

async function openMarkedTestAccount(
  options: LocalStoreOptions = {},
): Promise<AccountSession> {
  const store = openLocalStore(options);
  const started = await store.startSignIn();
  if (started.kind !== "started") {
    throw new Error(`test sign-in did not start: ${started.kind}`);
  }
  const opened = await store.completeSignIn(started.attemptId, testAccountId);
  if (opened.kind !== "opened") {
    throw new Error(`test sign-in did not complete: ${opened.kind}`);
  }
  return opened.account;
}

async function signOut(): Promise<string> {
  const store = openLocalStore();
  const { kind } = await store.signOut(testAccountId);
  return kind;
}

async function revoke(): Promise<string> {
  const { kind } = await openLocalStore().revoke(testAccountId);
  return kind;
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
  parseCalendarDate,
  openAccount,
  openMarkedTestAccount,
  signOut,
  revoke,
  dumpStores,
  nextMigrations,
  abortTransactionOnSecondWrite,
  quotaExceeded,
  showMovingPart,
};

declare global {
  interface Window {
    localHarness: typeof localHarness;
    bothValidated: () => Promise<void>;
    firstCommitted: () => Promise<void>;
  }
}

window.localHarness = localHarness;
