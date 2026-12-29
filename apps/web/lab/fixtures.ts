import { parseCalendarDate } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import type { AccountSession, LoggedDay, QueryResult } from "../src/local";

interface SyntheticAccount {
  readonly today: CalendarDate;
  readonly periods?: readonly Period[];
  readonly logged?: readonly LoggedDay[];
}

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
  logged = [],
}: SyntheticAccount): AccountSession {
  const stored = periods.map((period, index) => ({
    ...period,
    id: `synthetic-period-${String(index + 1)}`,
    revision: 1,
  }));
  return {
    accountId,
    today: () => today,
    readPeriods: () => Promise.resolve({ kind: "read", value: stored }),
    observePeriods: observed({
      accountId,
      dataRevision,
      periods: stored,
      gaps: [],
    }),
    readObservation: () => Promise.resolve({ kind: "read", value: undefined }),
    observeLoggedDays: observed({ accountId, dataRevision, days: logged }),
    observeObservation: (_date, listener) =>
      observed({ dataRevision, observation: undefined })(listener),
    readStatus: notStored,
    recordPeriodStart: notStored,
    setPeriodEnd: notStored,
    clearPeriodEnd: notStored,
    correctPeriodDates: notStored,
    deletePeriod: notStored,
    markHistoryGap: notStored,
    removeHistoryGap: notStored,
    setObservationField: notStored,
    clearObservationField: notStored,
    undoObservationChange: notStored,
    close: nothingToStop,
  };
}
