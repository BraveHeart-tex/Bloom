import {
  checkPeriodOverlap,
  compareCalendarDates,
  latestPeriodEnd,
  parseCalendarDate,
  today,
  validatePeriod,
} from "@bloom/domain";
import type { CalendarDate, DeviceClock, Invalid, Period } from "@bloom/domain";
import type { StoredPeriod } from "./databases";
import { runForecastInputCommand } from "./forecast";
import { saveReanchoredGaps } from "./gap-commands";
import type { GapAnswers } from "./gap-commands";
import type { CommandResult, Conflict } from "./results";
import type { CommandContext, Outcome } from "./runner";

interface RecordPeriodStart {
  readonly start?: string;
  readonly end?: string;
  readonly gapAnswers?: GapAnswers | undefined;
}

interface PeriodEdit {
  readonly id: string;
  readonly expectedRevision: number;
}

interface SetPeriodEnd extends PeriodEdit {
  readonly end: string;
}

interface CorrectPeriodDates extends PeriodEdit {
  readonly start: string;
  readonly end?: string;
  readonly gapAnswers?: GapAnswers | undefined;
}

export interface PeriodCommands {
  readonly recordPeriodStart: (
    input?: RecordPeriodStart,
  ) => Promise<CommandResult<StoredPeriod>>;
  readonly setPeriodEnd: (
    input: SetPeriodEnd,
  ) => Promise<CommandResult<StoredPeriod>>;
  readonly clearPeriodEnd: (
    input: PeriodEdit,
  ) => Promise<CommandResult<StoredPeriod>>;
  readonly correctPeriodDates: (
    input: CorrectPeriodDates,
  ) => Promise<CommandResult<StoredPeriod>>;
  readonly deletePeriod: (
    input: PeriodEdit,
  ) => Promise<CommandResult<{ readonly id: string }>>;
}

interface EnteredDates {
  readonly start: string;
  readonly end?: string | undefined;
}

function reasonsTooLate(
  dates: EnteredDates,
  now: CalendarDate,
  stored?: Period,
): Invalid["reasons"] {
  const limits = [
    { field: "start", latest: now, code: "after-today" },
    { field: "end", latest: latestPeriodEnd(now), code: "too-far-ahead" },
  ] as const;
  return limits
    .filter(({ field, latest }) => {
      const date = parseCalendarDate(dates[field]);
      return (
        date !== undefined &&
        date !== stored?.[field] &&
        compareCalendarDates(date, latest) > 0
      );
    })
    .map(({ field, code }) => ({ field, code }));
}

function checkDates(
  dates: EnteredDates,
  now: CalendarDate,
  stored?: Period,
): Period | Invalid {
  const result = validatePeriod(dates);
  const refused = result.kind === "valid" ? [] : result.reasons;
  const late = reasonsTooLate(dates, now, stored).filter(
    ({ field }) => !refused.some((reason) => reason.field === field),
  );
  return result.kind === "valid" && late.length === 0
    ? result.value
    : { kind: "invalid", reasons: [...late, ...refused] };
}

export function periodCommands(
  context: CommandContext,
  clock: DeviceClock,
  newId: () => string,
): PeriodCommands {
  const { db } = context;

  async function current(edit: PeriodEdit): Promise<StoredPeriod | Conflict> {
    const period = await db.periods.get(edit.id);
    return period?.revision === edit.expectedRevision
      ? period
      : { kind: "conflict", reason: "stale-revision" };
  }

  async function place(
    id: string,
    revision: number,
    dates: Period,
    gapAnswers?: GapAnswers,
  ): Promise<Outcome<StoredPeriod>> {
    const before = await db.periods.orderBy("start").toArray();
    const others = before.filter((period) => period.id !== id);
    const overlap = checkPeriodOverlap(dates, others);
    if (overlap.kind === "conflict") {
      return {
        kind: "conflict",
        reason: "overlap",
        periods: overlap.conflicts,
      };
    }
    const period: StoredPeriod = { id, revision, ...dates };
    await (revision === 1 ? db.periods.add(period) : db.periods.put(period));
    const unresolved = await saveReanchoredGaps(db, id, before, gapAnswers);
    return unresolved ?? { kind: "write", value: period };
  }

  function edit(
    input: PeriodEdit,
    dates: (period: StoredPeriod) => EnteredDates,
    gapAnswers?: GapAnswers,
  ): Promise<CommandResult<StoredPeriod>> {
    return runForecastInputCommand(context, async () => {
      const period = await current(input);
      if (!("revision" in period)) {
        return period;
      }
      const accepted = checkDates(dates(period), today(clock), period);
      return "kind" in accepted
        ? accepted
        : place(period.id, period.revision + 1, accepted, gapAnswers);
    });
  }

  return {
    recordPeriodStart(input = {}) {
      const now = today(clock);
      const period = checkDates(
        { start: input.start ?? now, end: input.end },
        now,
      );
      if ("kind" in period) {
        return Promise.resolve(period);
      }
      return runForecastInputCommand(context, () =>
        place(newId(), 1, period, input.gapAnswers),
      );
    },
    setPeriodEnd(input) {
      return edit(input, ({ start }) => ({ start, end: input.end }));
    },
    clearPeriodEnd(input) {
      return edit(input, (period) => ({ start: period.start }));
    },
    correctPeriodDates(input) {
      return edit(
        input,
        () => ({ start: input.start, end: input.end }),
        input.gapAnswers,
      );
    },
    deletePeriod(input) {
      return runForecastInputCommand(context, async () => {
        const period = await current(input);
        if (!("revision" in period)) {
          return period;
        }
        const before = await db.periods.orderBy("start").toArray();
        await db.periods.delete(period.id);
        const unresolved = await saveReanchoredGaps(db, period.id, before);
        return unresolved ?? { kind: "write", value: { id: period.id } };
      });
    },
  };
}
