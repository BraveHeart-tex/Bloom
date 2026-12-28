import { calendarMonth } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { useMemo } from "react";
import type { AccountSession, LoggedDays, PeriodHistory } from "../local";
import { useToday } from "./dates.ts";
import { useProjection } from "./use-projection.ts";
import type { Observe } from "./use-projection.ts";

export type History = ReturnType<typeof useHistory>;

export function useHistory(account: AccountSession) {
  const today = useToday(account);
  const { observePeriods } = account;
  const observe = useMemo(() => untilFailed(observePeriods), [observePeriods]);
  const periods = useProjection(observe);
  const logged = useLoggedDays(
    account,
    periods.kind === "read" ? today : undefined,
  );
  return { periods, logged };
}

export function useLoggedDays(
  account: AccountSession,
  month: CalendarDate | undefined,
) {
  const days = month === undefined ? [] : calendarMonth(month).days;
  const from = days[0];
  const to = days.at(-1);
  const observe = useMemo(
    (): Observe<LoggedDays> | undefined =>
      from === undefined || to === undefined
        ? undefined
        : (listener) => account.observeLoggedDays(listener, { from, to }),
    [account, from, to],
  );
  return useProjection(observe);
}

const untilFailed =
  (observe: Observe<PeriodHistory>): Observe<PeriodHistory> =>
  (listener) => {
    let hasFailed = false;
    return observe((result) => {
      if (hasFailed && result.kind === "read") return;
      hasFailed ||= result.kind === "storage-failed";
      listener(result);
    });
  };
