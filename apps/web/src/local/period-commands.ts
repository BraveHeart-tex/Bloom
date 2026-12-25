import {
  checkPeriodOverlap,
  compareCalendarDates,
  parseCalendarDate,
  today,
  validatePeriod,
} from "@bloom/domain";
import type { CalendarDate, DeviceClock, Invalid, Period } from "@bloom/domain";
import type { StoredPeriod } from "./databases";
import type { CommandResult, Conflict } from "./results";
import { runCommand } from "./runner";
import type { CommandContext, Outcome } from "./runner";

interface RecordPeriodStart {
  readonly start?: string;
  readonly end?: string;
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

function reasonsAfterToday(
  dates: EnteredDates,
  now: CalendarDate,
  stored?: Period,
): Invalid["reasons"] {
  return (["start", "end"] as const)
    .filter((field) => {
      const date = parseCalendarDate(dates[field]);
      return (
        date !== undefined &&
        date !== stored?.[field] &&
        compareCalendarDates(date, now) > 0
      );
    })
    .map((field) => ({ field, code: "after-today" }));
}

function checkDates(
  dates: EnteredDates,
  now: CalendarDate,
  stored?: Period,
): Period | Invalid {
  const result = validatePeriod(dates);
  const refused = result.kind === "valid" ? [] : result.reasons;
  const late = reasonsAfterToday(dates, now, stored).filter(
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
    created = false,
  ): Promise<Outcome<StoredPeriod>> {
    const others = (await db.periods.toArray()).filter(
      (period) => period.id !== id,
    );
    const overlap = checkPeriodOverlap(dates, others);
    if (overlap.kind === "conflict") {
      return {
        kind: "conflict",
        reason: "overlap",
        periods: overlap.conflicts,
      };
    }
    const period: StoredPeriod = { id, revision, ...dates };
    await (created ? db.periods.add(period) : db.periods.put(period));
    return { kind: "write", value: period };
  }

  function edit(
    input: PeriodEdit,
    dates: (period: StoredPeriod) => EnteredDates,
  ): Promise<CommandResult<StoredPeriod>> {
    return runCommand(context, async () => {
      const period = await current(input);
      if (!("revision" in period)) {
        return period;
      }
      const accepted = checkDates(dates(period), today(clock), period);
      return "kind" in accepted
        ? accepted
        : place(period.id, period.revision + 1, accepted);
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
      return runCommand(context, () => place(newId(), 1, period, true));
    },
    setPeriodEnd(input) {
      return edit(input, ({ start }) => ({ start, end: input.end }));
    },
    clearPeriodEnd(input) {
      return edit(input, (period) => ({ start: period.start }));
    },
    correctPeriodDates(input) {
      return edit(input, () => ({ start: input.start, end: input.end }));
    },
    deletePeriod(input) {
      return runCommand(context, async () => {
        const period = await current(input);
        if (!("revision" in period)) {
          return period;
        }
        await db.periods.delete(period.id);
        return { kind: "write", value: { id: period.id } };
      });
    },
  };
}
