import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  addDays,
  addMonths,
  calendarMonth,
  compareCalendarDates,
  formatCalendarDate,
  inclusiveSpan,
  isCalendarDate,
  parseCalendarDate,
  today,
} from "./index";
import {
  arithmeticDates,
  calendarDates,
  clockAt,
  dateText,
  day,
  dayOffsets,
  daysInMonth,
  existsLocally,
  impossibleDateTexts,
  instants,
  isLeapYear,
  localClock,
  localDays,
  malformedDateTexts,
  polyfillTemporal,
  startOfDayClock,
  timeZones,
  transitionDays,
  withAmbientTimeZone,
  yearMonths,
} from "./test-support/calendar-dates";

function nextDay(date: string): string {
  return polyfillTemporal.PlainDate.from(date).add({ days: 1 }).toString();
}

describe("validation", () => {
  test("accepts every generated Gregorian date unchanged", async () => {
    await fc.assert(
      fc.property(calendarDates(), (date) => {
        expect(parseCalendarDate(date)).toBe(date);
        expect(isCalendarDate(date)).toBe(true);
      }),
    );
  });

  test("rejects impossible dates", async () => {
    await fc.assert(
      fc.property(impossibleDateTexts(), (text) => {
        expect(parseCalendarDate(text)).toBeUndefined();
        expect(isCalendarDate(text)).toBe(false);
      }),
    );
  });

  test("rejects anything but fixed-width YYYY-MM-DD", async () => {
    await fc.assert(
      fc.property(malformedDateTexts(), (text) => {
        expect(parseCalendarDate(text)).toBeUndefined();
      }),
    );
    await fc.assert(
      fc.property(
        fc.string().filter((text) => !/^\d{4}-\d{2}-\d{2}$/.test(text)),
        (text) => {
          expect(parseCalendarDate(text)).toBeUndefined();
        },
      ),
    );
    await fc.assert(
      fc.property(
        fc.anything().filter((value) => typeof value !== "string"),
        (value) => {
          expect(parseCalendarDate(value)).toBeUndefined();
        },
      ),
    );
  });

  test("A1.2 rejects impossible dates and accepts leap days only in leap years", () => {
    expect(parseCalendarDate("2024-02-29")).toBe("2024-02-29");
    expect(parseCalendarDate("2000-02-29")).toBe("2000-02-29");
    expect(parseCalendarDate("2023-02-29")).toBeUndefined();
    expect(parseCalendarDate("1900-02-29")).toBeUndefined();
    expect(parseCalendarDate("2026-04-31")).toBeUndefined();
    expect(parseCalendarDate("2026-13-01")).toBeUndefined();
    expect(parseCalendarDate("2026-00-10")).toBeUndefined();
    expect(parseCalendarDate("0000-01-01")).toBeUndefined();
  });

  test("survives a serialization round trip unchanged", async () => {
    await fc.assert(
      fc.property(calendarDates(), (date) => {
        const restored: unknown = JSON.parse(JSON.stringify({ date }));
        expect(restored).toEqual({ date });
        expect(parseCalendarDate((restored as { date: unknown }).date)).toBe(
          date,
        );
      }),
    );
  });
});

describe("compare", () => {
  test("orders dates as their validated text orders", async () => {
    await fc.assert(
      fc.property(calendarDates(), calendarDates(), (left, right) => {
        const lexical = left < right ? -1 : left > right ? 1 : 0;
        expect(compareCalendarDates(left, right)).toBe(lexical);
        expect(compareCalendarDates(right, left)).toBe(-lexical);
      }),
    );
  });
});

describe("addDays", () => {
  test("adding zero is identity and adding then subtracting returns the date", async () => {
    await fc.assert(
      fc.property(arithmeticDates(), dayOffsets(), (date, days) => {
        expect(addDays(date, 0)).toBe(date);
        expect(addDays(addDays(date, days), -days)).toBe(date);
      }),
    );
  });

  test("composes additively", async () => {
    await fc.assert(
      fc.property(
        arithmeticDates(),
        dayOffsets(),
        dayOffsets(),
        (date, first, second) => {
          expect(addDays(addDays(date, first), second)).toBe(
            addDays(date, first + second),
          );
        },
      ),
    );
  });

  test("moves in the direction of its sign", async () => {
    await fc.assert(
      fc.property(arithmeticDates(), dayOffsets(), (date, days) => {
        expect(compareCalendarDates(addDays(date, days), date)).toBe(
          Math.sign(days),
        );
      }),
    );
  });

  test("rolls over month ends, year ends and leap days", async () => {
    await fc.assert(
      fc.property(yearMonths(1, 9998), ([year, month]) => {
        const last = day(dateText(year, month, daysInMonth(year, month)));
        const first =
          month === 12
            ? dateText(year + 1, 1, 1)
            : dateText(year, month + 1, 1);
        expect(addDays(last, 1)).toBe(first);
        expect(addDays(day(first), -1)).toBe(last);
        expect(addDays(day(dateText(year, 2, 28)), 1)).toBe(
          isLeapYear(year) ? dateText(year, 2, 29) : dateText(year, 3, 1),
        );
      }),
    );
  });

  test("refuses results outside fixed-width years and non-integer days", () => {
    expect(() => addDays(day("9999-12-31"), 1)).toThrow(RangeError);
    expect(() => addDays(day("0001-01-01"), -1)).toThrow(RangeError);
    expect(() => addDays(day("2026-01-01"), 0.5)).toThrow(RangeError);
    expect(() => addDays(day("2026-01-01"), Number.NaN)).toThrow(RangeError);
  });
});

describe("calendar months", () => {
  test("lists every day of the month, whose first day follows its weekday's blanks", async () => {
    await fc.assert(
      fc.property(calendarDates(), (date) => {
        const { days, blanks } = calendarMonth(date);
        const [year = 0, month = 0] = date.split("-").map(Number);
        expect(days).toEqual(
          Array.from({ length: daysInMonth(year, month) }, (_, index) =>
            dateText(year, month, index + 1),
          ),
        );
        expect(blanks).toBe(
          polyfillTemporal.PlainDate.from(dateText(year, month, 1)).dayOfWeek -
            1,
        );
      }),
    );
  });

  test("a month on from the last day of a longer month stays in the next month", () => {
    expect(addMonths(day("2026-01-31"), 1)).toBe("2026-02-28");
    expect(addMonths(day("2026-01-31"), -1)).toBe("2025-12-31");
  });
});

test("writes the parts asked for in English", () => {
  const date = day("2026-12-21");
  expect(
    formatCalendarDate(date, {
      weekday: "long",
      month: "long",
      day: "numeric",
    }),
  ).toBe("Monday, December 21");
  expect(formatCalendarDate(date, { month: "long" })).toBe("December");
});

describe("inclusiveSpan", () => {
  test("A1.2 December 1-5 spans 5 and Feb 28 to Mar 1 spans by leap year", () => {
    expect(inclusiveSpan(day("2026-12-01"), day("2026-12-05"))).toBe(5);
    expect(inclusiveSpan(day("2024-02-28"), day("2024-03-01"))).toBe(3);
    expect(inclusiveSpan(day("2023-02-28"), day("2023-03-01"))).toBe(2);
    expect(inclusiveSpan(day("2000-02-28"), day("2000-03-01"))).toBe(3);
    expect(inclusiveSpan(day("1900-02-28"), day("1900-03-01"))).toBe(2);
    expect(inclusiveSpan(day("2026-12-31"), day("2027-01-01"))).toBe(2);
  });

  test("counts both ends of a span made by adding days", async () => {
    await fc.assert(
      fc.property(
        arithmeticDates(),
        fc.integer({ min: 0, max: 40_000 }),
        (start, days) => {
          expect(inclusiveSpan(start, addDays(start, days))).toBe(days + 1);
          expect(inclusiveSpan(start, start)).toBe(1);
        },
      ),
    );
  });

  test("joins adjacent spans sharing a day", async () => {
    await fc.assert(
      fc.property(
        arithmeticDates(),
        fc.integer({ min: 0, max: 20_000 }),
        fc.integer({ min: 0, max: 20_000 }),
        (start, first, second) => {
          const middle = addDays(start, first);
          const end = addDays(middle, second);
          expect(
            inclusiveSpan(start, middle) + inclusiveSpan(middle, end) - 1,
          ).toBe(inclusiveSpan(start, end));
        },
      ),
    );
  });

  test("spans a whole year as 365 or 366 days", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 9999 }), (year) => {
        expect(
          inclusiveSpan(day(dateText(year, 1, 1)), day(dateText(year, 12, 31))),
        ).toBe(isLeapYear(year) ? 366 : 365);
      }),
    );
  });

  test("refuses an end before its start", async () => {
    await fc.assert(
      fc.property(
        arithmeticDates(),
        fc.integer({ min: 1, max: 40_000 }),
        (end, days) => {
          expect(() => inclusiveSpan(addDays(end, days), end)).toThrow(
            RangeError,
          );
        },
      ),
    );
  });
});

describe("today", () => {
  test("A1.1 resolves 23:59 to that day and 00:00 to the next in any zone", async () => {
    await fc.assert(
      fc.property(localDays(), ({ timeZone, date }) => {
        const following = nextDay(date);
        fc.pre(existsLocally(following, timeZone));
        expect(today(localClock(date, "23:59", timeZone))).toBe(date);
        expect(today(localClock(date, "23:59:59.999", timeZone))).toBe(date);
        expect(today(startOfDayClock(following, timeZone))).toBe(following);
      }),
    );
  });

  test("A1.1 resolves local midnight on offset-transition days in any zone", async () => {
    await fc.assert(
      fc.property(transitionDays(), ({ timeZone, date }) => {
        const before = polyfillTemporal.PlainDate.from(date)
          .subtract({ days: 1 })
          .toString();
        for (const [current, following] of [
          [before, date],
          [date, nextDay(date)],
        ] as const) {
          if (
            !existsLocally(current, timeZone) ||
            !existsLocally(following, timeZone)
          ) {
            continue;
          }
          expect(today(localClock(current, "23:59", timeZone))).toBe(current);
          expect(today(startOfDayClock(following, timeZone))).toBe(following);
        }
      }),
    );
  });

  test("A1.1 resolves DST days, including a zone whose midnight is skipped", () => {
    expect(today(localClock("2026-03-08", "23:59", "America/New_York"))).toBe(
      "2026-03-08",
    );
    expect(today(localClock("2026-11-01", "23:59", "America/New_York"))).toBe(
      "2026-11-01",
    );
    expect(today(startOfDayClock("2026-11-02", "America/New_York"))).toBe(
      "2026-11-02",
    );
    expect(today(localClock("2026-09-05", "23:59", "America/Santiago"))).toBe(
      "2026-09-05",
    );
    expect(today(startOfDayClock("2026-09-06", "America/Santiago"))).toBe(
      "2026-09-06",
    );
  });

  test("A1.1 keeps an assigned date when the device zone changes afterwards", async () => {
    await fc.assert(
      fc.property(
        instants(),
        timeZones(),
        timeZones(),
        fc.integer({ min: -400, max: 400 }),
        (instant, assignedZone, laterZone, days) => {
          const assigned = today(clockAt(instant, assignedZone));
          const stored = JSON.stringify(assigned);
          const shifted = addDays(assigned, days);
          withAmbientTimeZone(laterZone, () => {
            expect(JSON.stringify(assigned)).toBe(stored);
            expect(parseCalendarDate(assigned)).toBe(assigned);
            expect(addDays(assigned, days)).toBe(shifted);
            expect(compareCalendarDates(shifted, assigned)).toBe(
              Math.sign(days),
            );
            expect(inclusiveSpan(assigned, assigned)).toBe(1);
          });
        },
      ),
    );
  });

  test("reads the clock it is given rather than ambient time", () => {
    expect(today(clockAt(Date.UTC(2001, 0, 1, 12), "UTC"))).toBe("2001-01-01");
    expect(today(clockAt(Date.UTC(2001, 0, 1, 12), "Pacific/Kiritimati"))).toBe(
      "2001-01-02",
    );
    expect(today(clockAt(Date.UTC(2001, 0, 1, 12), "Pacific/Pago_Pago"))).toBe(
      "2001-01-01",
    );
  });
});

describe("engine parity", () => {
  test("the domain's Temporal agrees with the pinned polyfill implementation", async () => {
    await fc.assert(
      fc.property(
        arithmeticDates(),
        arithmeticDates(),
        dayOffsets(),
        (left, right, days) => {
          const polyfillLeft = polyfillTemporal.PlainDate.from(left);
          expect(addDays(left, days)).toBe(
            polyfillLeft.add({ days }).toString(),
          );
          expect(compareCalendarDates(left, right)).toBe(
            polyfillTemporal.PlainDate.compare(polyfillLeft, right),
          );
          const [start, end] = left <= right ? [left, right] : [right, left];
          expect(inclusiveSpan(start, end)).toBe(
            polyfillTemporal.PlainDate.from(start).until(end).days + 1,
          );
        },
      ),
    );
    await fc.assert(
      fc.property(instants(), timeZones(), (instant, timeZone) => {
        expect(today(clockAt(instant, timeZone))).toBe(
          polyfillTemporal.Instant.fromEpochMilliseconds(instant)
            .toZonedDateTimeISO(timeZone)
            .toPlainDate()
            .toString(),
        );
      }),
    );
  });
});
