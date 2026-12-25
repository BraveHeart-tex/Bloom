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

function reasonsAfterToday(
  dates: { readonly start: string; readonly end?: string | undefined },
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

function refuseAfterToday(
  dates: Period,
  now: CalendarDate,
  stored: Period,
): Period | Invalid {
  const reasons = reasonsAfterToday(dates, now, stored);
  return reasons.length === 0 ? dates : { kind: "invalid", reasons };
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
    dates: (period: StoredPeriod) => Period | Invalid,
  ): Promise<CommandResult<StoredPeriod>> {
    return runCommand(context, async () => {
      const period = await current(input);
      if (!("revision" in period)) {
        return period;
      }
      const next = dates(period);
      const accepted =
        "kind" in next ? next : refuseAfterToday(next, today(clock), period);
      return "kind" in accepted
        ? accepted
        : place(period.id, period.revision + 1, accepted);
    });
  }

  function validated(input: unknown): Period | Invalid {
    const result = validatePeriod(input);
    return result.kind === "valid" ? result.value : result;
  }

  return {
    recordPeriodStart(input = {}) {
      const now = today(clock);
      const dates = { start: input.start ?? now, end: input.end };
      const period = validated(dates);
      const refused = "kind" in period ? period.reasons : [];
      const late = reasonsAfterToday(dates, now).filter(
        ({ field }) => !refused.some((reason) => reason.field === field),
      );
      if ("kind" in period || late.length > 0) {
        return Promise.resolve({
          kind: "invalid",
          reasons: [...late, ...refused],
        });
      }
      return runCommand(context, () => place(newId(), 1, period, true));
    },
    setPeriodEnd(input) {
      return edit(input, (period) =>
        validated({ start: period.start, end: input.end }),
      );
    },
    clearPeriodEnd(input) {
      return edit(input, (period) => ({ start: period.start }));
    },
    correctPeriodDates(input) {
      const dates = validated(
        input.end === undefined
          ? { start: input.start }
          : { start: input.start, end: input.end },
      );
      if ("kind" in dates) {
        return Promise.resolve(dates);
      }
      return edit(input, () => dates);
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
