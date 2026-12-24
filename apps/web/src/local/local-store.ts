import type { CalendarDate, DeviceClock } from "@bloom/domain";
import { Dexie } from "dexie";
import {
  accountTables,
  openAccountDatabase,
  openControlDatabase,
} from "./databases";
import type { Migration } from "./migrations";
import type {
  AccountDatabase,
  AccountMeta,
  IndexedDbAccess,
  StoredPeriod,
} from "./databases";
import { periodCommands } from "./period-commands";
import type { PeriodCommands } from "./period-commands";
import { projections } from "./projections";
import type { ProjectionListener } from "./projections";
import { storageFailed } from "./results";
import type {
  Fenced,
  MigrationFailed,
  QueryResult,
  ReloadRequired,
  StorageFailed,
} from "./results";
import type { CommandProbes } from "./runner";

export interface LocalStoreOptions {
  readonly storage?: IndexedDbAccess;
  readonly clock?: DeviceClock;
  readonly newId?: () => string;
  readonly probes?: CommandProbes;
  readonly migrations?: readonly Migration[];
  readonly onReloadRequired?: () => void;
}

interface AccountStatus {
  readonly dataRevision: number;
  readonly reminderDirty: boolean;
}

export interface PeriodHistory {
  readonly accountId: string;
  readonly dataRevision: number;
  readonly periods: readonly StoredPeriod[];
}

interface PeriodStartRange {
  readonly from?: CalendarDate;
  readonly to?: CalendarDate;
}

export interface AccountSession extends PeriodCommands {
  readonly accountId: string;
  readonly readPeriods: () => Promise<QueryResult<readonly StoredPeriod[]>>;
  readonly observePeriods: (
    listener: ProjectionListener<PeriodHistory>,
    range?: PeriodStartRange,
  ) => () => void;
  readonly readStatus: () => Promise<QueryResult<AccountStatus>>;
  readonly close: () => void;
}

type OpenAccountResult =
  | { readonly kind: "opened"; readonly account: AccountSession }
  | Fenced
  | MigrationFailed
  | ReloadRequired
  | StorageFailed;

type OpenMarkedAccountResult =
  OpenAccountResult | { readonly kind: "no-access" };

export interface LocalStore {
  readonly openAccount: (accountId: string) => Promise<OpenAccountResult>;
  readonly openMarkedAccount: () => Promise<OpenMarkedAccountResult>;
  readonly close: () => void;
}

const deviceClock: DeviceClock = {
  epochMilliseconds: () => Date.now(),
  timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
};

function browserStorage(): IndexedDbAccess {
  return {
    indexedDB: globalThis.indexedDB,
    IDBKeyRange: globalThis.IDBKeyRange,
  };
}

function usable(
  meta: AccountMeta | undefined,
  accountId: string,
): meta is AccountMeta {
  return meta !== undefined && !meta.signedOut && meta.owner === accountId;
}

async function ownedMeta(
  db: AccountDatabase,
  accountId: string,
): Promise<AccountMeta> {
  return db.transaction("rw", db.meta, async () => {
    const existing = await db.meta.get("account");
    if (existing !== undefined) {
      return existing;
    }
    const created: AccountMeta = {
      key: "account",
      owner: accountId,
      dataRevision: 0,
      datasetGeneration: 0,
      signedOut: false,
    };
    await db.meta.add(created);
    return created;
  });
}

export function openLocalStore(options: LocalStoreOptions = {}): LocalStore {
  const storage = options.storage ?? browserStorage();
  const clock = options.clock ?? deviceClock;
  const newId = options.newId ?? (() => crypto.randomUUID());
  const probes = options.probes ?? {};
  const { migrations, onReloadRequired = () => undefined } = options;
  let controlOutdated = false;
  const control = openControlDatabase(storage, {
    onNewerVersion: () => {
      controlOutdated = true;
    },
    onReloadRequired: () => {
      controlOutdated = true;
      onReloadRequired();
    },
  });
  let active: string | undefined;
  let disposeActive: (() => void) | undefined;

  function session(
    accountId: string,
    db: AccountDatabase,
    live: ReturnType<typeof projections>,
  ): AccountSession {
    let closed = false;
    const isActive = () => !closed && active === accountId;

    async function read<T>(
      query: (meta: AccountMeta) => Promise<T>,
    ): Promise<QueryResult<T>> {
      try {
        return await db.transaction("r", accountTables(db), async () => {
          const meta = await db.meta.get("account");
          if (!isActive() || !usable(meta, accountId)) {
            return { kind: "fenced" as const };
          }
          return { kind: "read" as const, value: await query(meta) };
        });
      } catch (error) {
        return storageFailed(error);
      }
    }

    return {
      accountId,
      ...periodCommands({ accountId, db, isActive, probes }, clock, newId),
      readPeriods: () => read(() => db.periods.orderBy("start").toArray()),
      observePeriods: (listener, range = {}) =>
        live.observe(
          () =>
            read(async (meta) => ({
              accountId,
              dataRevision: meta.dataRevision,
              periods: await db.periods
                .where("start")
                .between(
                  range.from ?? Dexie.minKey,
                  range.to ?? Dexie.maxKey,
                  true,
                  true,
                )
                .toArray(),
            })),
          listener,
        ),
      readStatus: () =>
        read(async (meta) => ({
          dataRevision: meta.dataRevision,
          reminderDirty:
            (await db.reminderIntent.get("reminders"))?.dirty === true,
        })),
      close() {
        closed = true;
        live.dispose();
        db.close();
      },
    };
  }

  async function openAccount(accountId: string): Promise<OpenAccountResult> {
    let db: AccountDatabase | undefined;
    const opening = { done: false, upgradeFailed: false, newer: false };
    try {
      const access = await control.access.get(accountId);
      if (access?.signedOut === true) {
        return { kind: "fenced" };
      }
      db = openAccountDatabase(storage, accountId, {
        migrations,
        onUpgradeFailure: () => {
          opening.upgradeFailed = true;
        },
        onNewerVersion: () => {
          opening.newer = true;
          if (opening.done) {
            onReloadRequired();
          }
        },
        onReloadRequired,
      });
      if (!usable(await ownedMeta(db, accountId), accountId)) {
        db.close();
        return { kind: "fenced" };
      }
      opening.done = true;
      disposeActive?.();
      const live = projections();
      disposeActive = live.dispose;
      active = accountId;
      return { kind: "opened", account: session(accountId, db, live) };
    } catch (error) {
      db?.close();
      if (opening.newer || controlOutdated) {
        return { kind: "reload-required" };
      }
      return opening.upgradeFailed
        ? { kind: "migration-failed" }
        : storageFailed(error);
    }
  }

  async function openMarkedAccount(): Promise<OpenMarkedAccountResult> {
    let granted;
    try {
      const rows = await control.access.toArray();
      granted = rows.filter(({ signedOut }) => !signedOut);
    } catch (error) {
      return controlOutdated
        ? { kind: "reload-required" }
        : storageFailed(error);
    }
    const [marked, ...others] = granted;
    if (marked === undefined || others.length > 0) {
      return { kind: "no-access" };
    }
    return openAccount(marked.accountId);
  }

  return {
    openAccount,
    openMarkedAccount,
    close() {
      disposeActive?.();
      active = undefined;
      control.close();
    },
  };
}
