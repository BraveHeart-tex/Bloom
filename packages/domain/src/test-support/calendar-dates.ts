import * as fc from "fast-check";
import { Temporal } from "temporal-polyfill/implementation";
import { parseCalendarDate } from "../index";
import type { CalendarDate, DeviceClock } from "../index";

export const polyfillTemporal = Temporal;

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) {
    return 29;
  }
  const length = monthLengths[month - 1];
  if (length === undefined) {
    throw new RangeError(`no month ${String(month)}`);
  }
  return length;
}

export function dateText(year: number, month: number, day: number): string {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

export function day(text: string): CalendarDate {
  const date = parseCalendarDate(text);
  if (date === undefined) {
    throw new RangeError(`synthetic date ${text} is not a calendar date`);
  }
  return date;
}

export function clockAt(
  epochMilliseconds: number,
  timeZone: string,
): DeviceClock {
  return {
    epochMilliseconds: () => epochMilliseconds,
    timeZone: () => timeZone,
  };
}

export function localClock(
  date: string,
  time: string,
  timeZone: string,
): DeviceClock {
  return clockAt(
    Temporal.PlainDateTime.from(`${date}T${time}`).toZonedDateTime(timeZone, {
      disambiguation: "earlier",
    }).epochMilliseconds,
    timeZone,
  );
}

export function existsLocally(date: string, timeZone: string): boolean {
  return (
    Temporal.PlainDate.from(date)
      .toZonedDateTime({ timeZone })
      .startOfDay()
      .toPlainDate()
      .toString() === date
  );
}

export function startOfDayClock(date: string, timeZone: string): DeviceClock {
  return clockAt(
    Temporal.PlainDate.from(date).toZonedDateTime({ timeZone }).startOfDay()
      .epochMilliseconds,
    timeZone,
  );
}

export const yearMonths = (minYear = 1, maxYear = 9999) =>
  fc.tuple(
    fc.integer({ min: minYear, max: maxYear }),
    fc.integer({ min: 1, max: 12 }),
  );

export const calendarDates = (minYear = 1, maxYear = 9999) =>
  yearMonths(minYear, maxYear).chain(([year, month]) =>
    fc
      .integer({ min: 1, max: daysInMonth(year, month) })
      .map((dayOfMonth) => day(dateText(year, month, dayOfMonth))),
  );

export const arithmeticDates = () => calendarDates(1000, 8999);

export const dayOffsets = () => fc.integer({ min: -40_000, max: 40_000 });

export const impossibleDateTexts = () =>
  fc.oneof(
    yearMonths().chain(([year, month]) =>
      fc
        .integer({ min: daysInMonth(year, month) + 1, max: 99 })
        .map((dayOfMonth) => dateText(year, month, dayOfMonth)),
    ),
    fc
      .tuple(
        fc.integer({ min: 0, max: 9999 }),
        fc.oneof(fc.constant(0), fc.integer({ min: 13, max: 99 })),
        fc.integer({ min: 1, max: 28 }),
      )
      .map(([year, month, dayOfMonth]) => dateText(year, month, dayOfMonth)),
    yearMonths().map(([year, month]) => dateText(year, month, 0)),
    fc
      .tuple(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 }))
      .map(([month, dayOfMonth]) => dateText(0, month, dayOfMonth)),
  );

export const malformedDateTexts = () =>
  calendarDates().chain((date) => {
    const [year = "", month = "", dayOfMonth = ""] = date.split("-");
    const variants = [
      `${year}-${String(Number(month))}-${dayOfMonth}`,
      `${year}-${month}-${String(Number(dayOfMonth))}`,
      `+00${year}-${month}-${dayOfMonth}`,
      `${year}${month}${dayOfMonth}`,
      `${year}/${month}/${dayOfMonth}`,
      `${date}T00:00`,
      `${date}Z`,
      ` ${date}`,
      `${date} `,
      `${date}[u-ca=gregory]`,
    ];
    return fc.constantFrom(...variants.filter((text) => text !== date));
  });

export const timeZones = () =>
  fc.constantFrom(...Intl.supportedValuesOf("timeZone"));

const zoneInstantRange = {
  min: Date.UTC(1971, 0, 1),
  max: Date.UTC(2099, 0, 1),
};

export const instants = () => fc.integer(zoneInstantRange);

export const localDays = () =>
  fc.tuple(timeZones(), instants()).map(([timeZone, epochMilliseconds]) => ({
    timeZone,
    date: Temporal.Instant.fromEpochMilliseconds(epochMilliseconds)
      .toZonedDateTimeISO(timeZone)
      .toPlainDate()
      .toString(),
  }));

export const transitionDays = () =>
  fc
    .tuple(timeZones(), instants())
    .map(([timeZone, epochMilliseconds]) => {
      const zoned =
        Temporal.Instant.fromEpochMilliseconds(
          epochMilliseconds,
        ).toZonedDateTimeISO(timeZone);
      const transition =
        zoned.getTimeZoneTransition("next") ??
        zoned.getTimeZoneTransition("previous");
      return transition === null
        ? undefined
        : { timeZone, date: transition.toPlainDate().toString() };
    })
    .filter((found) => found !== undefined);

const ambient = (
  globalThis as unknown as {
    process: { env: Record<string, string | undefined> };
  }
).process.env;

export function withAmbientTimeZone(
  timeZone: string,
  run: () => Promise<void>,
): Promise<void>;
export function withAmbientTimeZone(timeZone: string, run: () => void): void;
export function withAmbientTimeZone(
  timeZone: string,
  run: () => void | Promise<void>,
): void | Promise<void> {
  const previous = ambient.TZ;
  const restore = () => {
    if (previous === undefined) {
      delete ambient.TZ;
    } else {
      ambient.TZ = previous;
    }
  };
  ambient.TZ = timeZone;
  let result: void | Promise<void>;
  try {
    result = run();
  } catch (error) {
    restore();
    throw error;
  }
  if (result instanceof Promise) {
    return result.finally(restore);
  }
  restore();
}
