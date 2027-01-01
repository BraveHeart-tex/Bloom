import { Dexie } from "dexie";
import type { EntityTable, Table } from "dexie";
import type {
  CalendarDate,
  DailyObservation,
  IncompleteHistoryGap,
  OngoingContraceptionContext,
  PredictionPolicies,
  PredictionResults,
  Provenance,
  SexualEncounter,
} from "@bloom/domain";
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
  readonly accessVersion: number;
}

interface OnboardingClosed {
  readonly key: "onboarding";
}

type StoredMeta = AccountMeta | OnboardingClosed;

interface ReminderIntent {
  readonly key: "reminders";
  readonly dirty: boolean;
  readonly dataRevision: number;
}

export interface StoredObservation extends DailyObservation {
  readonly revision: number;
}

export interface StoredGap extends IncompleteHistoryGap {
  readonly id: string;
}

export interface StoredEncounter extends SexualEncounter {
  readonly id: string;
  readonly revision: number;
  readonly addedRevision: number;
}

interface SexualActivitySetting {
  readonly key: "sexual-activity";
  readonly enabled: boolean;
}

export interface LengthSetting {
  readonly key: "usual-period-length" | "cycle-length";
  readonly days: number;
}

interface ContraceptionSetting {
  readonly key: "contraception-context";
  readonly context: OngoingContraceptionContext;
}

interface PauseSetting {
  readonly key: "manual-prediction-pause";
  readonly paused: boolean;
}

type StoredSetting =
  SexualActivitySetting | LengthSetting | ContraceptionSetting | PauseSetting;

export type ForecastResults = PredictionResults<
  Provenance & { readonly inputDataRevision: number }
>;

export interface Forecast extends ForecastResults {
  readonly isContraceptionSet: boolean;
  readonly notYetOn?: CalendarDate;
}

interface StoredResult {
  readonly output: string;
  readonly policyId: PredictionPolicies[keyof ForecastResults]["id"];
  readonly policyVersion: number;
  readonly inputDataRevision: number;
  readonly result: ForecastResults[keyof ForecastResults];
}

interface StoredCheckIn {
  readonly output: "check-in";
  readonly answer: "not-yet";
  readonly date: CalendarDate;
}

export type StoredForecast = StoredResult | StoredCheckIn;

export type AccountDatabase = Dexie & {
  readonly periods: EntityTable<StoredPeriod, "id">;
  readonly dailyObservations: EntityTable<StoredObservation, "date">;
  readonly encounters: EntityTable<StoredEncounter, "id">;
  readonly historyGaps: EntityTable<StoredGap, "id">;
  readonly settings: Table<StoredSetting, StoredSetting["key"]>;
  readonly forecastState: Table<StoredForecast, StoredForecast["output"]>;
  readonly meta: Table<StoredMeta, StoredMeta["key"]>;
  readonly reminderIntent: EntityTable<ReminderIntent, "key">;
};

export async function readAccountMeta(
  db: AccountDatabase,
): Promise<AccountMeta | undefined> {
  const meta = await db.meta.get("account");
  return meta?.key === "account" ? meta : undefined;
}

export function accountTables(db: AccountDatabase) {
  return [
    db.periods,
    db.dailyObservations,
    db.encounters,
    db.historyGaps,
    db.settings,
    db.forecastState,
    db.meta,
    db.reminderIntent,
  ];
}

export interface AccountAccess {
  readonly accountId: string;
  readonly state: "granted" | "signed-out" | "revoked";
  readonly version: number;
  readonly fenceCopyPending: boolean;
}

interface SignInAttempt {
  readonly key: "attempt";
  readonly id: string;
}

interface PendingSignOut {
  readonly accountId: string;
}

export type ControlDatabase = Dexie & {
  readonly access: EntityTable<AccountAccess, "accountId">;
  readonly signInAttempt: EntityTable<SignInAttempt, "key">;
  readonly pendingSignOut: EntityTable<PendingSignOut, "accountId">;
};

function accountDatabaseName(accountId: string): string {
  return `bloom-account-${accountId}`;
}

const controlDatabaseName = "bloom-control";

const nativeVersionsPerDeclared = 10;

function refusingNewerVersions(
  indexedDB: IDBFactory,
  declaredVersion: () => number,
  refuse: () => void,
): IDBFactory {
  return {
    open(name, version) {
      const request = indexedDB.open(name, version);
      request.addEventListener("success", (event) => {
        const connection = request.result;
        const stored = Math.floor(
          connection.version / nativeVersionsPerDeclared,
        );
        if (stored > declaredVersion()) {
          event.stopImmediatePropagation();
          connection.close();
          refuse();
        }
      });
      return request;
    },
    deleteDatabase: (name) => indexedDB.deleteDatabase(name),
    databases: () => indexedDB.databases(),
    cmp: (first, second) => indexedDB.cmp(first, second),
  };
}

interface OutdatedCodeSignals {
  readonly onNewerVersion?: () => void;
  readonly onReloadRequired?: () => void;
}

function databaseClosedToOutdatedCode(
  storage: IndexedDbAccess,
  name: string,
  {
    onNewerVersion = () => undefined,
    onReloadRequired = () => undefined,
  }: OutdatedCodeSignals,
): Dexie {
  const db: Dexie = new Dexie(name, {
    ...storage,
    indexedDB: refusingNewerVersions(
      storage.indexedDB,
      () => db.verno,
      () => {
        db.close({ disableAutoOpen: true });
        onNewerVersion();
      },
    ),
  });
  db.on("versionchange", () => {
    db.close({ disableAutoOpen: true });
    onReloadRequired();
    return false;
  });
  return db;
}

interface AccountSchema extends OutdatedCodeSignals {
  readonly migrations?: readonly Migration[] | undefined;
  readonly onUpgradeFailure?: () => void;
}

export function openAccountDatabase(
  storage: IndexedDbAccess,
  accountId: string,
  {
    migrations = accountMigrations,
    onUpgradeFailure = () => undefined,
    ...signals
  }: AccountSchema = {},
): AccountDatabase {
  const db = databaseClosedToOutdatedCode(
    storage,
    accountDatabaseName(accountId),
    signals,
  );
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
  return db as AccountDatabase;
}

export function openControlDatabase(
  storage: IndexedDbAccess,
  signals: OutdatedCodeSignals = {},
): ControlDatabase {
  const db = databaseClosedToOutdatedCode(
    storage,
    controlDatabaseName,
    signals,
  );
  db.version(1).stores({
    access: "accountId",
    signInAttempt: "key",
    pendingSignOut: "accountId",
  });
  return db as ControlDatabase;
}
