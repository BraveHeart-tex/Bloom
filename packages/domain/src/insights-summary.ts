import { compareCalendarDates } from "./calendar-date";
import type { CalendarDate } from "./calendar-date";
import { cycleLengths, startIntervals } from "./cycle-length";
import type { CycleLength, RecordedStart } from "./cycle-length";
import { symptoms } from "./daily-observation";
import type { DailyObservation, Symptom } from "./daily-observation";
import { gapId } from "./incomplete-history-gap";
import type { IncompleteHistoryGap } from "./incomplete-history-gap";
import { periodDuration } from "./period";
import type { Period } from "./period";

const minimumValuesForAverage = 3;

interface DaysSummary<Value, Exclusion> {
  readonly values: readonly Value[];
  readonly count: number;
  readonly range?: { readonly shortest: number; readonly longest: number };
  readonly average?: number;
  readonly excluded: readonly Exclusion[];
}

interface IncompleteInterval {
  readonly reason: "incomplete-history";
  readonly from?: CalendarDate;
  readonly to?: CalendarDate;
}

interface KnownDuration {
  readonly start: CalendarDate;
  readonly end: CalendarDate;
  readonly days: number;
}

interface UnknownDuration {
  readonly reason: "unknown-end";
  readonly start: CalendarDate;
}

interface UnfinishedDuration {
  readonly reason: "end-not-passed";
  readonly start: CalendarDate;
  readonly end: CalendarDate;
}

interface SymptomSummary {
  readonly symptom: Symptom;
  readonly dates: readonly CalendarDate[];
  readonly count: number;
}

function summarizeDays<Value extends { readonly days: number }, Exclusion>(
  values: readonly Value[],
  excluded: readonly Exclusion[],
): DaysSummary<Value, Exclusion> {
  const days = values.map((value) => value.days);
  const count = days.length;
  const total = days.reduce((sum, value) => sum + value, 0);
  return {
    values,
    count,
    ...(count > 0 && {
      range: { shortest: Math.min(...days), longest: Math.max(...days) },
    }),
    ...(count >= minimumValuesForAverage && {
      average: Math.round(total / count),
    }),
    excluded,
  };
}

function byStart<P extends { readonly start: CalendarDate }>(
  periods: readonly P[],
): readonly P[] {
  return [...periods].sort((left, right) =>
    compareCalendarDates(left.start, right.start),
  );
}

function incompleteIntervals(
  periods: readonly RecordedStart[],
  gaps: readonly IncompleteHistoryGap[],
): readonly IncompleteInterval[] {
  const reason = "incomplete-history";
  const ordered = byStart(periods);
  const earliest = ordered[0];
  const latest = ordered.at(-1);
  if (earliest === undefined || latest === undefined) {
    return [];
  }
  const marked = new Set(gaps.map(({ anchor }) => gapId(anchor)));
  const before = gapId({ kind: "before-earliest", earliest: earliest.id });
  const after = gapId({ kind: "after-latest", latest: latest.id });
  return [
    ...(marked.has(before) ? [{ reason, to: earliest.start } as const] : []),
    ...startIntervals(ordered, gaps)
      .filter(({ holdsGap }) => holdsGap)
      .map(({ from, to }) => ({ reason, from, to }) as const),
    ...(marked.has(after) ? [{ reason, from: latest.start } as const] : []),
  ];
}

export function summarizeCycles(
  periods: readonly RecordedStart[],
  gaps: readonly IncompleteHistoryGap[],
): DaysSummary<CycleLength, IncompleteInterval> {
  return summarizeDays(
    cycleLengths(periods, gaps),
    incompleteIntervals(periods, gaps),
  );
}

export function summarizePeriodDurations(
  periods: readonly Period[],
  today: CalendarDate,
): DaysSummary<KnownDuration, UnknownDuration | UnfinishedDuration> {
  const values: KnownDuration[] = [];
  const excluded: (UnknownDuration | UnfinishedDuration)[] = [];
  for (const period of byStart(periods)) {
    const { start, end } = period;
    const days = periodDuration(period);
    if (end === undefined || days === undefined) {
      excluded.push({ reason: "unknown-end", start });
    } else if (compareCalendarDates(end, today) >= 0) {
      excluded.push({ reason: "end-not-passed", start, end });
    } else {
      values.push({ start, end, days });
    }
  }
  return summarizeDays(values, excluded);
}

export function summarizeSymptoms(
  observations: readonly DailyObservation[],
): readonly SymptomSummary[] {
  return symptoms.flatMap((symptom) => {
    const dates = observations
      .filter(({ symptoms: recorded }) => recorded?.[symptom] !== undefined)
      .map(({ date }) => date)
      .sort(compareCalendarDates);
    return dates.length === 0 ? [] : [{ symptom, dates, count: dates.length }];
  });
}
