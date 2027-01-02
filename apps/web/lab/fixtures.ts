import {
  addDays,
  gapId,
  parseCalendarDate,
  summarizeSymptoms,
} from "@bloom/domain";
import type {
  CalendarDate,
  DailyObservation,
  GapAnchor,
  Period,
  SexualEncounter,
  UnavailableReason,
} from "@bloom/domain";
import type {
  AccountSession,
  Forecast,
  LoggedDay,
  QueryResult,
} from "../src/local";
import type {
  OfflineReadiness,
  Readiness,
} from "../src/pwa/offline-readiness.ts";

type ExpectedPeriod = Extract<
  Forecast["expectedPeriod"],
  { kind: "available" }
>;

interface SyntheticAccount {
  readonly today: CalendarDate;
  readonly periods?: readonly Period[];
  readonly gaps?: readonly GapAnchor[];
  readonly logged?: readonly Omit<LoggedDay, "hasSpottingAnswer">[];
  readonly observations?: readonly DailyObservation[];
  readonly isSexualActivityOn?: boolean;
  readonly encounterDates?: readonly CalendarDate[];
  readonly encounters?: readonly SexualEncounter[];
  readonly usualPeriodLength?: number | undefined;
  readonly cycleLength?: number | undefined;
  readonly isOnboardingDue?: boolean;
  readonly noEstimate?: UnavailableReason;
  readonly notYetOn?: CalendarDate;
  readonly isContraceptionSet?: boolean;
  readonly estimates?: {
    readonly lutealStart: CalendarDate;
    readonly ovulation: CalendarDate;
    readonly cycleLength: number;
    readonly later?: readonly [CalendarDate, CalendarDate];
  };
  readonly expectedPeriod?: Omit<ExpectedPeriod["estimate"], "later"> & {
    readonly later?: ExpectedPeriod["estimate"]["later"];
    readonly basis: ExpectedPeriod["basis"];
  };
}

const nextCycles = <Value>(
  {
    ovulation,
    cycleLength,
    later: [second, third] = [
      addDays(ovulation, cycleLength),
      addDays(ovulation, cycleLength * 2),
    ],
  }: NonNullable<SyntheticAccount["estimates"]>,
  of: (ovulation: CalendarDate) => Value,
) => [of(ovulation), of(second), of(third)] as const;

const accountId = "synthetic-lab-account";
const dataRevision = 1;

export function date(value: string): CalendarDate {
  const parsed = parseCalendarDate(value);
  if (parsed === undefined) throw new Error(`not a calendar date: ${value}`);
  return parsed;
}

const nothingToStop = () => undefined;

const observed =
  <T>(value: T) =>
  (listener: (result: QueryResult<T>) => void) => {
    listener({ kind: "read", value });
    return nothingToStop;
  };

const notStored = () =>
  Promise.resolve({ kind: "storage-failed", code: "unavailable" } as const);

export function accountWith({
  today,
  periods = [],
  gaps = [],
  logged = [],
  observations = [],
  isSexualActivityOn = false,
  encounterDates = [],
  encounters = [],
  usualPeriodLength,
  cycleLength,
  isOnboardingDue = false,
  noEstimate = "output-not-enabled",
  notYetOn,
  isContraceptionSet = true,
  estimates,
  expectedPeriod,
}: SyntheticAccount): AccountSession {
  const stored = periods.map((period, index) => ({
    ...period,
    id: `synthetic-period-${String(index + 1)}`,
    revision: 1,
  }));
  const unavailable = { kind: "unavailable", reason: noEstimate } as const;
  const estimated = <Estimate>(estimate: Estimate) => ({
    kind: "available" as const,
    estimate,
    basis: { kind: "starting-cycle" as const, cycleLength: 28 },
    provenance: {
      policyId: "test-policy-secondary" as const,
      policyVersion: 1,
      referenceDate: today,
      inputDataRevision: dataRevision,
    },
  });
  const observationOf = (day: CalendarDate) => {
    const observation = observations.find(({ date }) => date === day);
    return observation && { ...observation, revision: 1 };
  };
  return {
    accountId,
    today: () => today,
    readOnboarding: () =>
      Promise.resolve({ kind: "read", value: { isDue: isOnboardingDue } }),
    readPeriods: () => Promise.resolve({ kind: "read", value: stored }),
    observePeriods: observed({
      accountId,
      dataRevision,
      periods: stored,
      gaps: gaps.map((anchor) => ({ id: gapId(anchor), anchor })),
    }),
    readObservation: (day) =>
      Promise.resolve({ kind: "read", value: observationOf(day) }),
    observeLoggedDays: observed({
      accountId,
      dataRevision,
      days: logged.map((day) => ({
        ...day,
        hasSpottingAnswer: day.hasSpotting,
      })),
    }),
    observeSymptoms: observed({
      accountId,
      dataRevision,
      symptoms: summarizeSymptoms(observations),
    }),
    observeObservation: (day, listener) =>
      observed({ dataRevision, observation: observationOf(day) })(listener),
    observeUsualPeriodLength: observed({
      dataRevision,
      days: usualPeriodLength,
    }),
    observeCycleLength: observed({ dataRevision, days: cycleLength }),
    observeSexualActivityVisibility: observed({
      dataRevision,
      enabled: isSexualActivityOn,
    }),
    observeEncounterDays: observed({
      accountId,
      dataRevision,
      dates: encounterDates,
    }),
    observeEncounters: (day, listener) =>
      observed({
        dataRevision,
        enabled: isSexualActivityOn,
        encounters: encounters
          .filter(({ date }) => date === day)
          .map((encounter, index) => ({
            ...encounter,
            id: `synthetic-encounter-${String(index + 1)}`,
            revision: 1,
            addedRevision: index + 1,
          })),
      })(listener),
    readForecast: () =>
      Promise.resolve({
        kind: "read",
        value: {
          expectedPeriod: expectedPeriod
            ? {
                kind: "available",
                estimate: {
                  start: expectedPeriod.start,
                  end: expectedPeriod.end,
                  later: expectedPeriod.later ?? [],
                  ...(expectedPeriod.daysLate !== undefined && {
                    daysLate: expectedPeriod.daysLate,
                  }),
                },
                basis: expectedPeriod.basis,
                provenance: {
                  policyId: "test-policy-expected-period",
                  policyVersion: 1,
                  referenceDate: today,
                  inputDataRevision: dataRevision,
                },
              }
            : unavailable,
          ...(estimates
            ? {
                estimatedOvulationDate: estimated(
                  nextCycles(estimates, (ovulation) => ovulation),
                ),
                fertileWindowEstimate: estimated(
                  nextCycles(estimates, (ovulation) => ({
                    first: addDays(ovulation, -5),
                    last: ovulation,
                  })),
                ),
                estimatedCyclePhase: estimated({
                  phase:
                    today < estimates.lutealStart
                      ? ("follicular" as const)
                      : ("luteal" as const),
                  start: today,
                  lutealStart: estimates.lutealStart,
                }),
              }
            : {
                estimatedOvulationDate: unavailable,
                fertileWindowEstimate: unavailable,
                estimatedCyclePhase: unavailable,
              }),
          isContraceptionSet,
          ...(notYetOn && { notYetOn }),
        },
      }),
    readStatus: notStored,
    recordPeriodStart: notStored,
    setPeriodEnd: notStored,
    setUsualPeriodLengthAndEnd: notStored,
    clearPeriodEnd: notStored,
    correctPeriodDates: notStored,
    deletePeriod: notStored,
    markHistoryGap: notStored,
    removeHistoryGap: notStored,
    setObservationField: notStored,
    clearObservationField: notStored,
    undoObservationChange: notStored,
    setUsualPeriodLength: notStored,
    clearUsualPeriodLength: notStored,
    setCycleLength: notStored,
    clearCycleLength: notStored,
    closeOnboarding: notStored,
    answerNotYet: notStored,
    setSexualActivityVisibility: notStored,
    addEncounter: notStored,
    editEncounter: notStored,
    deleteEncounter: notStored,
    close: nothingToStop,
  };
}

export const readinessAt = (state: Readiness): OfflineReadiness => ({
  current: () => state,
  subscribe: () => () => undefined,
  tryAgain: () => undefined,
});
