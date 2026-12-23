import { Dexie } from "dexie";
import type { EntityTable } from "dexie";
import type { CalendarDate } from "@bloom/domain";
import { accountMigrations } from "./migrations";
import type { Migration } from "./migrations";

export interface IndexedDbAccess {
  readonly indexedDB: IDBFactory;
  readonly IDBKeyRange: typeof IDBKeyRange;
}

export interface StoredPeriod {
  readonly id: string;
  readonly revision: number;
  readonly start: CalendarDate;
  readonly end?: CalendarDate;
}

export interface AccountMeta {
  readonly key: "account";
  readonly owner: string;
  readonly dataRevision: number;
  readonly datasetGeneration: number;
  readonly signedOut: boolean;
}

interface ReminderIntent {
  readonly key: "reminders";
  readonly dirty: boolean;
  readonly dataRevision: number;
}

export type AccountDatabase = Dexie & {
  readonly periods: EntityTable<StoredPeriod, "id">;
  readonly meta: EntityTable<AccountMeta, "key">;
  readonly reminderIntent: EntityTable<ReminderIntent, "key">;
};

interface AccountAccess {
  readonly accountId: string;
  readonly signedOut: boolean;
}

export type ControlDatabase = Dexie & {
  readonly access: EntityTable<AccountAccess, "accountId">;
};

function accountDatabaseName(accountId: string): string {
  return `bloom-account-${accountId}`;
}

const controlDatabaseName = "bloom-control";

interface AccountSchema {
  readonly migrations?: readonly Migration[] | undefined;
  readonly onUpgradeFailure?: () => void;
  readonly onReloadRequired?: () => void;
}

export function openAccountDatabase(
  storage: IndexedDbAccess,
  accountId: string,
  {
    migrations = accountMigrations,
    onUpgradeFailure = () => undefined,
    onReloadRequired = () => undefined,
  }: AccountSchema = {},
): AccountDatabase {
  const db = new Dexie(accountDatabaseName(accountId), storage);
  for (const { version, stores, upgrade } of migrations) {
    const declared = db.version(version).stores(stores);
    if (upgrade !== undefined) {
      declared.upgrade(async (transaction) => {
        try {
          await upgrade(transaction);
        } catch (error) {
          onUpgradeFailure();
          throw error;
        }
      });
    }
  }
  db.on("versionchange", () => {
    db.close({ disableAutoOpen: true });
    onReloadRequired();
    return false;
  });
  return db as AccountDatabase;
}

export function openControlDatabase(storage: IndexedDbAccess): ControlDatabase {
  const db = new Dexie(controlDatabaseName, storage);
  db.version(1).stores({ access: "accountId" });
  return db as ControlDatabase;
}
