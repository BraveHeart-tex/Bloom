import {
  loggedMarkers,
  shippedPolicies,
  summarizeSymptoms,
  today,
} from "@bloom/domain";
import type {
  CalendarDate,
  DeviceClock,
  PredictionPolicies,
} from "@bloom/domain";
import { Dexie } from "dexie";
import { accessCommands, syncAccountAccess } from "./access-commands";
import type { AccessCommands } from "./access-commands";
import { checkInCommands } from "./check-in-commands";
import type { CheckInCommands } from "./check-in-commands";
import {
  accountTables,
  openAccountDatabase,
  openControlDatabase,
  readAccountMeta,
} from "./databases";
import type { Migration } from "./migrations";
import type {
  AccountAccess,
  AccountDatabase,
  AccountMeta,
  Forecast,
  IndexedDbAccess,
  StoredEncounter,
  StoredGap,
  StoredObservation,
  StoredPeriod,
} from "./databases";
import {
  encounterCommands,
  isSexualActivityEnabled,
} from "./encounter-commands";
import type { EncounterCommands } from "./encounter-commands";
import { lengthCommands, readLength } from "./length-commands";
import type { LengthCommands } from "./length-commands";
import { forecastQuery } from "./forecast";
import { gapCommands } from "./gap-commands";
import type { GapCommands } from "./gap-commands";
import { observationCommands } from "./observation-commands";
import type { ObservationCommands } from "./observation-commands";
import { isOnboardingDue, onboardingCommands } from "./onboarding-commands";
import type { OnboardingCommands } from "./onboarding-commands";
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
  Revoked,
  StorageFailed,
} from "./results";
import { isOpenFor } from "./runner";
import type { CommandProbes } from "./runner";

export interface LocalStoreOptions {
  readonly storage?: IndexedDbAccess;
  readonly clock?: DeviceClock;
  readonly newId?: () => string;
  readonly policies?: PredictionPolicies;
  readonly probes?: CommandProbes;
  readonly migrations?: readonly Migration[];
  readonly onReloadRequired?: () => void;
  readonly onAccessEnded?: () => void;
}

interface AccountStatus {
  readonly dataRevision: number;
  readonly reminderDirty: boolean;
}

export interface PeriodHistory {
  readonly accountId: string;
  readonly dataRevision: number;
  readonly periods: readonly StoredPeriod[];
  readonly gaps: readonly StoredGap[];
}

export interface DayObservation {
  readonly dataRevision: number;
  readonly observation: StoredObservation | undefined;
}

export interface LoggedDay {
  readonly date: CalendarDate;
  readonly hasSpotting: boolean;
  readonly hasSpottingAnswer: boolean;
  readonly hasOther: boolean;
}

export interface LoggedDays {
  readonly accountId: string;
  readonly dataRevision: number;
  readonly days: readonly LoggedDay[];
}

export interface RecordedSymptoms {
  readonly accountId: string;
  readonly dataRevision: number;
  readonly symptoms: ReturnType<typeof summarizeSymptoms>;
}

interface SexualActivitySection {
  readonly dataRevision: number;
  readonly enabled: boolean;
}

interface EncounterDays {
  readonly accountId: string;
  readonly dataRevision: number;
  readonly dates: readonly CalendarDate[];
}

interface ObservedLength {
  readonly dataRevision: number;
  readonly days: number | undefined;
}

export interface DayEncounters extends SexualActivitySection {
  readonly encounters: readonly StoredEncounter[];
}

interface DateRange {
  readonly from?: CalendarDate;
  readonly to?: CalendarDate;
}

export interface AccountSession
  extends
    PeriodCommands,
    GapCommands,
    ObservationCommands,
    EncounterCommands,
    LengthCommands,
    OnboardingCommands,
    CheckInCommands {
  readonly accountId: string;
  readonly today: () => CalendarDate;
  readonly readOnboarding: () => Promise<
    QueryResult<{ readonly isDue: boolean }>
  >;
  readonly readPeriods: () => Promise<QueryResult<readonly StoredPeriod[]>>;
  readonly observePeriods: (
    listener: ProjectionListener<PeriodHistory>,
    range?: DateRange,
  ) => () => void;
  readonly readObservation: (
    date: CalendarDate,
  ) => Promise<QueryResult<StoredObservation | undefined>>;
  readonly observeLoggedDays: (
    listener: ProjectionListener<LoggedDays>,
    range: Required<DateRange>,
  ) => () => void;
  readonly observeSymptoms: (
    listener: ProjectionListener<RecordedSymptoms>,
  ) => () => void;
  readonly observeObservation: (
    date: CalendarDate,
    listener: ProjectionListener<DayObservation>,
  ) => () => void;
  readonly observeUsualPeriodLength: (
    listener: ProjectionListener<ObservedLength>,
  ) => () => void;
  readonly observeCycleLength: (
    listener: ProjectionListener<ObservedLength>,
  ) => () => void;
  readonly observeSexualActivityVisibility: (
    listener: ProjectionListener<SexualActivitySection>,
  ) => () => void;
  readonly observeEncounterDays: (
    listener: ProjectionListener<EncounterDays>,
    range: Required<DateRange>,
  ) => () => void;
  readonly observeEncounters: (
    date: CalendarDate,
    listener: ProjectionListener<DayEncounters>,
  ) => () => void;
  readonly readForecast: () => Promise<QueryResult<Forecast>>;
  readonly readStatus: () => Promise<QueryResult<AccountStatus>>;
  readonly close: () => void;
}

export type OpenAccountResult =
  | { readonly kind: "opened"; readonly account: AccountSession }
  | Fenced
  | Revoked
  | MigrationFailed
  | ReloadRequired
  | StorageFailed;

type OpenMarkedAccountResult =
  OpenAccountResult | { readonly kind: "no-access" };

export interface LocalStore extends AccessCommands<OpenAccountResult> {
  readonly openAccount: (accountId: string) => Promise<OpenAccountResult>;
  readonly openMarkedAccount: () => Promise<OpenMarkedAccountResult>;
  readonly openAccountId: () => string | undefined;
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

class OutdatedCode extends Error {}

function lastChanged(
  rows: readonly AccountAccess[],
): AccountAccess | undefined {
  return rows.toSorted((a, b) => b.version - a.version)[0];
}

class SessionEnded extends Error {}

export function openLocalStore(options: LocalStoreOptions = {}): LocalStore {
  const storage = options.storage ?? browserStorage();
  const clock = options.clock ?? deviceClock;
  const newId = options.newId ?? (() => crypto.randomUUID());
  const policies = options.policies ?? shippedPolicies;
  const probes = options.probes ?? {};
  const {
    migrations,
    onReloadRequired = () => undefined,
    onAccessEnded = () => undefined,
  } = options;
  const betweenSteps = async () => {
    await probes.betweenAccessSteps?.();
  };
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

  function endSession(accountId: string): void {
    if (active !== accountId) {
      return;
    }
    active = undefined;
    disposeActive?.();
    onAccessEnded();
  }

  function endWithAccess(
    accountId: string,
    accessVersion: number,
    live: ReturnType<typeof projections>,
  ): void {
    live.observe(
      async () => ({
        kind: "read",
        value: await control.access.get(accountId),
      }),
      (result) => {
        if (
          result.kind === "read" &&
          result.value !== undefined &&
          (result.value.state !== "granted" ||
            result.value.version !== accessVersion)
        ) {
          endSession(accountId);
        }
      },
    );
  }

  function session(
    accountId: string,
    accessVersion: number,
    db: AccountDatabase,
    live: ReturnType<typeof projections>,
  ): AccountSession {
    let closed = false;
    const isActive = () => !closed && active === accountId;

    async function whileOpen<T>(
      mode: "r" | "rw",
      query: (meta: AccountMeta) => Promise<T>,
    ): Promise<QueryResult<T>> {
      try {
        return await db.transaction(mode, accountTables(db), async () => {
          const meta = await readAccountMeta(db);
          if (!isActive() || !isOpenFor(meta, { accountId, accessVersion })) {
            return { kind: "fenced" as const };
          }
          const value = await query(meta);
          if (!isActive()) {
            throw new SessionEnded();
          }
          return { kind: "read" as const, value };
        });
      } catch (error) {
        return error instanceof SessionEnded
          ? { kind: "fenced" }
          : storageFailed(error);
      }
    }

    const read = <T>(query: (meta: AccountMeta) => Promise<T>) =>
      whileOpen("r", query);

    const context = { accountId, accessVersion, db, isActive, probes };

    return {
      accountId,
      today: () => today(clock),
      ...periodCommands(context, clock, newId),
      ...gapCommands(context),
      ...observationCommands(context, clock),
      ...encounterCommands(context, clock, newId),
      ...lengthCommands(context),
      ...onboardingCommands(context),
      ...checkInCommands(context, clock),
      readOnboarding: () =>
        read(async () => ({ isDue: await isOnboardingDue(db) })),
      readObservation: (date) => read(() => db.dailyObservations.get(date)),
      observeObservation: (date, listener) =>
        live.observe(
          () =>
            read(async ({ dataRevision }) => ({
              dataRevision,
              observation: await db.dailyObservations.get(date),
            })),
          listener,
        ),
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
              gaps: await db.historyGaps.toArray(),
            })),
          listener,
        ),
      observeLoggedDays: (listener, { from, to }) =>
        live.observe(
          () =>
            read(async (meta) => {
              const observations = await db.dailyObservations
                .where("date")
                .between(from, to, true, true)
                .toArray();
              return {
                accountId,
                dataRevision: meta.dataRevision,
                days: observations.map((observation) => ({
                  date: observation.date,
                  ...loggedMarkers(observation),
                })),
              };
            }),
          listener,
        ),
      observeSymptoms: (listener) =>
        live.observe(
          () =>
            read(async ({ dataRevision }) => ({
              accountId,
              dataRevision,
              symptoms: summarizeSymptoms(await db.dailyObservations.toArray()),
            })),
          listener,
        ),
      observeUsualPeriodLength: (listener) =>
        live.observe(
          () =>
            read(async ({ dataRevision }) => ({
              dataRevision,
              days: await readLength(db, "usual-period-length"),
            })),
          listener,
        ),
      observeCycleLength: (listener) =>
        live.observe(
          () =>
            read(async ({ dataRevision }) => ({
              dataRevision,
              days: await readLength(db, "cycle-length"),
            })),
          listener,
        ),
      observeSexualActivityVisibility: (listener) =>
        live.observe(
          () =>
            read(async ({ dataRevision }) => ({
              dataRevision,
              enabled: await isSexualActivityEnabled(db),
            })),
          listener,
        ),
      observeEncounterDays: (listener, { from, to }) =>
        live.observe(
          () =>
            read(async ({ dataRevision }) => {
              const encounters = (await isSexualActivityEnabled(db))
                ? await db.encounters
                    .where("date")
                    .between(from, to, true, true)
                    .toArray()
                : [];
              return {
                accountId,
                dataRevision,
                dates: [...new Set(encounters.map(({ date }) => date))],
              };
            }),
          listener,
        ),
      observeEncounters: (date, listener) =>
        live.observe(
          () =>
            read(async ({ dataRevision }) => {
              const enabled = await isSexualActivityEnabled(db);
              return {
                dataRevision,
                enabled,
                encounters: enabled
                  ? await db.encounters.where({ date }).sortBy("addedRevision")
                  : [],
              };
            }),
          listener,
        ),
      readForecast: forecastQuery({
        db,
        whileOpen,
        policies,
        referenceDate: () => today(clock),
        probes,
      }),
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

  function connection(accountId: string) {
    const seen = { opened: false, upgradeFailed: false, newer: false };
    const db = openAccountDatabase(storage, accountId, {
      migrations,
      onUpgradeFailure: () => {
        seen.upgradeFailed = true;
      },
      onNewerVersion: () => {
        seen.newer = true;
        if (seen.opened) {
          onReloadRequired();
        }
      },
      onReloadRequired,
    });
    return { db, seen };
  }

  async function openAccount(accountId: string): Promise<OpenAccountResult> {
    let opening: ReturnType<typeof connection> | undefined;
    try {
      const access = await control.access.get(accountId);
      if (access !== undefined && access.state !== "granted") {
        return { kind: access.state === "revoked" ? "revoked" : "fenced" };
      }
      await betweenSteps();
      opening = connection(accountId);
      const { db, seen } = opening;
      const { accessVersion, ...meta } = await syncAccountAccess(
        db,
        accountId,
        access,
      );
      if (meta.signedOut || meta.owner !== accountId) {
        db.close();
        return { kind: "fenced" };
      }
      seen.opened = true;
      disposeActive?.();
      const live = projections();
      disposeActive = live.dispose;
      active = accountId;
      endWithAccess(accountId, accessVersion, live);
      return {
        kind: "opened",
        account: session(accountId, accessVersion, db, live),
      };
    } catch (error) {
      opening?.db.close();
      if (opening?.seen.newer === true || controlOutdated) {
        return { kind: "reload-required" };
      }
      return opening?.seen.upgradeFailed === true
        ? { kind: "migration-failed" }
        : storageFailed(error);
    }
  }

  const access = accessCommands({
    control,
    async withAccount(accountId, use) {
      const { db, seen } = connection(accountId);
      try {
        return await use(db);
      } catch (error) {
        throw seen.newer ? new OutdatedCode() : error;
      } finally {
        db.close();
      }
    },
    openAccount,
    endSession,
    failed: (error) =>
      controlOutdated || error instanceof OutdatedCode
        ? { kind: "reload-required" }
        : storageFailed(error),
    newId,
    betweenSteps,
  });

  async function openMarkedAccount(): Promise<OpenMarkedAccountResult> {
    let rows;
    try {
      rows = await control.access.toArray();
    } catch (error) {
      return controlOutdated
        ? { kind: "reload-required" }
        : storageFailed(error);
    }
    await access.finishFences(rows);
    const [marked, ...others] = rows.filter(({ state }) => state === "granted");
    if (marked === undefined && lastChanged(rows)?.state === "revoked") {
      return { kind: "revoked" };
    }
    if (marked === undefined || others.length > 0) {
      return { kind: "no-access" };
    }
    return openAccount(marked.accountId);
  }

  return {
    ...access.commands,
    openAccount,
    openMarkedAccount,
    openAccountId: () => active,
    close() {
      disposeActive?.();
      active = undefined;
      control.close();
    },
  };
}
