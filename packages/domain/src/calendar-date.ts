import { Temporal } from "temporal-polyfill";

declare const calendarDateBrand: unique symbol;

export type CalendarDate = string & { readonly [calendarDateBrand]: true };

export interface DeviceClock {
  readonly epochMilliseconds: () => number;
  readonly timeZone: () => string;
}

const fixedWidth = /^\d{4}-\d{2}-\d{2}$/;
const earliest = Temporal.PlainDate.from("0001-01-01");
const latest = Temporal.PlainDate.from("9999-12-31");

function inRange(date: Temporal.PlainDate): boolean {
  return (
    Temporal.PlainDate.compare(date, earliest) >= 0 &&
    Temporal.PlainDate.compare(date, latest) <= 0
  );
}

function fromPlainDate(date: Temporal.PlainDate): CalendarDate {
  if (!inRange(date)) {
    throw new RangeError("calendar date outside 0001-01-01..9999-12-31");
  }
  return date.toString() as CalendarDate;
}

function toPlainDate(date: CalendarDate): Temporal.PlainDate {
  return Temporal.PlainDate.from(date);
}

export function parseCalendarDate(value: unknown): CalendarDate | undefined {
  if (typeof value !== "string" || !fixedWidth.test(value)) {
    return undefined;
  }
  let date: Temporal.PlainDate;
  try {
    date = Temporal.PlainDate.from(value, { overflow: "reject" });
  } catch {
    return undefined;
  }
  return inRange(date) ? (value as CalendarDate) : undefined;
}

export function isCalendarDate(value: unknown): value is CalendarDate {
  return parseCalendarDate(value) !== undefined;
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  if (!Number.isSafeInteger(days)) {
    throw new RangeError("days must be a safe integer");
  }
  return fromPlainDate(toPlainDate(date).add({ days }));
}

export function addMonths(date: CalendarDate, months: number): CalendarDate {
  return fromPlainDate(toPlainDate(date).add({ months }));
}

interface CalendarMonth {
  readonly days: readonly CalendarDate[];
  readonly blanks: number;
}

export function calendarMonth(date: CalendarDate): CalendarMonth {
  const first = toPlainDate(date).with({ day: 1 });
  return {
    days: Array.from({ length: first.daysInMonth }, (_, index) =>
      fromPlainDate(first.with({ day: index + 1 })),
    ),
    blanks: first.dayOfWeek - 1,
  };
}

export function formatCalendarDate(
  date: CalendarDate,
  parts: Intl.DateTimeFormatOptions,
): string {
  return toPlainDate(date).toLocaleString("en-US", parts);
}

export function compareCalendarDates(
  left: CalendarDate,
  right: CalendarDate,
): number {
  return Temporal.PlainDate.compare(toPlainDate(left), toPlainDate(right));
}

export function inclusiveSpan(start: CalendarDate, end: CalendarDate): number {
  if (compareCalendarDates(start, end) > 0) {
    throw new RangeError("span end precedes its start");
  }
  return (
    toPlainDate(start).until(toPlainDate(end), { largestUnit: "days" }).days + 1
  );
}

export function today(clock: DeviceClock): CalendarDate {
  return fromPlainDate(
    Temporal.Instant.fromEpochMilliseconds(clock.epochMilliseconds())
      .toZonedDateTimeISO(clock.timeZone())
      .toPlainDate(),
  );
}
