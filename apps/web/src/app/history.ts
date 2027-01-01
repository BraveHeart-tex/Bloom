import { calendarMonth } from "@bloom/domain";
import type { CalendarDate, DailyObservation } from "@bloom/domain";
import { useEffect, useMemo, useState } from "react";
import type {
  AccountSession,
  Forecast,
  PeriodHistory,
  QueryResult,
} from "../local";
import { useToday } from "./dates.ts";
import type { SecondaryForecast } from "./estimate-copy.ts";
import { useProjection } from "./use-projection.ts";
import type { Observe } from "./use-projection.ts";

interface CalendarPlace {
  readonly shown: CalendarDate;
  readonly chosen?: { readonly day: CalendarDate; readonly on: CalendarDate };
}

export type History = ReturnType<typeof useHistory>;

export function useHistory(account: AccountSession) {
  const today = useToday(account);
  const { observePeriods, observeSymptoms } = account;
  const observe = useMemo(() => untilFailed(observePeriods), [observePeriods]);
  const periods = useProjection(observe);
  const { periodsWithEstimate, readForecastAgain } = usePeriodsWithEstimate(
    account,
    periods,
    today,
  );
  const observeRecorded = useMemo(
    () => untilFailed(observeSymptoms),
    [observeSymptoms],
  );
  const symptoms = useProjection(
    periods.kind === "read" ? observeRecorded : undefined,
  );
  const [{ shown, chosen }, setPlace] = useState<CalendarPlace>({
    shown: today,
  });
  const isThisMonth = shown.slice(0, 7) === today.slice(0, 7);
  const selected =
    chosen?.on === today ? chosen.day : isThisMonth ? today : undefined;
  const thisMonth = periodsWithEstimate.kind === "read" ? today : undefined;
  const otherMonth = isThisMonth ? undefined : shown;
  const loggedThisMonth = useMonth(account.observeLoggedDays, thisMonth);
  const [hasReadCalendar, setHasReadCalendar] = useState(false);
  if (!hasReadCalendar && loggedThisMonth.kind === "read")
    setHasReadCalendar(true);
  const loggedOther = useMonth(account.observeLoggedDays, otherMonth);
  const encountersThisMonth = useMonth(account.observeEncounterDays, thisMonth);
  const encountersOther = useMonth(account.observeEncounterDays, otherMonth);
  const sexualActivity = useProjection(account.observeSexualActivityVisibility);
  const { observeObservation } = account;
  const observedDay = periods.kind === "read" ? selected : undefined;
  const observeSelected = useMemo(
    ():
      | Observe<{ readonly observation?: DailyObservation | undefined }>
      | undefined =>
      observedDay && ((listener) => observeObservation(observedDay, listener)),
    [observeObservation, observedDay],
  );
  const observation = useProjection(observeSelected);
  const usualPeriodLength = useProjection(account.observeUsualPeriodLength);
  const cycleLength = useProjection(account.observeCycleLength);
  return {
    periods,
    periodsWithEstimate,
    readForecastAgain,
    symptoms,
    isCalendarLoading: !hasReadCalendar,
    logged: isThisMonth ? loggedThisMonth : loggedOther,
    encounters: isThisMonth ? encountersThisMonth : encountersOther,
    sexualActivity,
    observation,
    usualPeriodLength,
    cycleLength,
    shown,
    selected,
    setPlace,
  };
}

interface PeriodsWithEstimate extends PeriodHistory {
  readonly expectedPeriod: Forecast["expectedPeriod"] | undefined;
  readonly notYetOn: Forecast["notYetOn"];
  readonly secondary: SecondaryForecast | undefined;
}

function usePeriodsWithEstimate(
  { readForecast }: Pick<AccountSession, "readForecast">,
  periods: ReturnType<typeof useProjection<PeriodHistory>>,
  today: CalendarDate,
) {
  const [reads, setReads] = useState(0);
  const [seen, setSeen] = useState<{
    readonly readForecast: AccountSession["readForecast"];
    readonly value: PeriodsWithEstimate;
  }>();
  const history = periods.kind === "read" ? periods.value : undefined;
  useEffect(() => {
    if (history === undefined) return;
    let isCurrent = true;
    void readForecast().then((forecast) => {
      if (!isCurrent) return;
      const secondary = forecast.kind === "read" ? forecast.value : undefined;
      setSeen({
        readForecast,
        value: {
          ...history,
          expectedPeriod: secondary?.expectedPeriod,
          notYetOn: secondary?.notYetOn,
          secondary,
        },
      });
    });
    return () => {
      isCurrent = false;
    };
  }, [readForecast, history, today, reads]);
  const periodsWithEstimate: ReturnType<
    typeof useProjection<PeriodsWithEstimate>
  > =
    periods.kind !== "read"
      ? periods
      : seen?.readForecast === readForecast
        ? { kind: "read", value: seen.value }
        : { kind: "loading" };
  return {
    periodsWithEstimate,
    readForecastAgain: () => {
      setReads((count) => count + 1);
    },
  };
}

function useMonth<T>(
  observeRange: (
    listener: (result: QueryResult<T>) => void,
    range: { readonly from: CalendarDate; readonly to: CalendarDate },
  ) => () => void,
  month: CalendarDate | undefined,
) {
  const days = month === undefined ? [] : calendarMonth(month).days;
  const from = days[0];
  const to = days.at(-1);
  const observe = useMemo(
    (): Observe<T> | undefined =>
      from === undefined || to === undefined
        ? undefined
        : (listener) => observeRange(listener, { from, to }),
    [observeRange, from, to],
  );
  return useProjection(observe);
}

const untilFailed =
  <T>(observe: Observe<T>): Observe<T> =>
  (listener) => {
    let hasFailed = false;
    return observe((result) => {
      if (hasFailed && result.kind === "read") return;
      hasFailed ||= result.kind === "storage-failed";
      listener(result);
    });
  };
