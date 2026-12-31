import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  checkPeriodOverlap,
  endBeforePossibleSpotting,
  periodDuration,
  validatePeriod,
} from "./index";
import type { Period } from "./index";
import { day } from "./test-support/calendar-dates";
import {
  endBeforeStartPeriods,
  malformedPeriodInputs,
  occupiedOffsets,
  periodAt,
  periodHistories,
  periodPlacements,
  periods,
} from "./test-support/periods";
import type { PeriodAt } from "./test-support/periods";

function period(start: string, end?: string): Period {
  return end === undefined
    ? { start: day(start) }
    : { start: day(start), end: day(end) };
}

function intersects(left: PeriodAt, right: PeriodAt): boolean {
  const a = occupiedOffsets(left);
  const b = occupiedOffsets(right);
  return a.first <= b.last && b.first <= a.last;
}

describe("period validation", () => {
  test("accepts every valid period unchanged", async () => {
    await fc.assert(
      fc.property(periods(), (candidate) => {
        expect(validatePeriod(candidate)).toEqual({
          kind: "valid",
          value: candidate,
        });
      }),
    );
  });

  test("an end before its start is invalid and carries no period", async () => {
    await fc.assert(
      fc.property(endBeforeStartPeriods(), (candidate) => {
        expect(validatePeriod(candidate)).toEqual({
          kind: "invalid",
          reasons: [{ field: "end", code: "end-before-start" }],
        });
      }),
    );
  });

  test("malformed input is invalid and carries no period", async () => {
    await fc.assert(
      fc.property(malformedPeriodInputs(), (input) => {
        const result = validatePeriod(input);
        expect(result.kind).toBe("invalid");
        expect(Object.keys(result).sort()).toEqual(["kind", "reasons"]);
      }),
    );
  });

  test("an end on the start day is a one-day period", () => {
    expect(validatePeriod({ start: "2024-03-09", end: "2024-03-09" })).toEqual({
      kind: "valid",
      value: period("2024-03-09", "2024-03-09"),
    });
  });

  test("an absent end stays unknown", () => {
    expect(validatePeriod({ start: "2024-03-09" })).toEqual({
      kind: "valid",
      value: { start: "2024-03-09" },
    });
  });
});

describe("period duration", () => {
  test("is the inclusive span: December 1-5 is 5 days", () => {
    expect(periodDuration(period("2024-12-01", "2024-12-05"))).toBe(5);
  });

  test("spans February 28 to March 1 in leap and non-leap years", () => {
    expect(periodDuration(period("2024-02-28", "2024-03-01"))).toBe(3);
    expect(periodDuration(period("2023-02-28", "2023-03-01"))).toBe(2);
    expect(periodDuration(period("2000-02-28", "2000-03-01"))).toBe(3);
    expect(periodDuration(period("1900-02-28", "1900-03-01"))).toBe(2);
  });

  test("a one-day period lasts 1 day", () => {
    expect(periodDuration(period("2024-06-10", "2024-06-10"))).toBe(1);
  });

  test("is absent when the end is unknown", () => {
    expect(periodDuration(period("2024-12-01"))).toBeUndefined();
  });
});

describe("possible spotting after a period", () => {
  test.each([
    ["on the last day", "2026-12-25", undefined],
    ["1 day after", "2026-12-26", "2026-12-25"],
    ["2 days after", "2026-12-27", "2026-12-25"],
    ["3 days after", "2026-12-28", undefined],
    ["across a month's end", "2026-12-01", "2026-11-30"],
  ])("%s", (_, date, end) => {
    const periods = [
      period("2026-11-26", "2026-11-30"),
      period("2026-12-21", "2026-12-25"),
    ];
    expect(endBeforePossibleSpotting(day(date), periods)).toBe(end);
  });

  test("is absent when the last day is unknown", () => {
    const periods = [period("2026-12-21")];
    expect(
      endBeforePossibleSpotting(day("2026-12-22"), periods),
    ).toBeUndefined();
  });

  test.each([
    ["2026-12-26", undefined],
    ["2026-12-27", "2026-12-26"],
  ])(
    "is never on a day of the next period, and then follows that one: %s",
    (date, end) => {
      const periods = [
        period("2026-12-26", "2026-12-26"),
        period("2026-12-21", "2026-12-25"),
      ];
      expect(endBeforePossibleSpotting(day(date), periods)).toBe(end);
    },
  );
});

describe("period overlap", () => {
  test.each([
    {
      shape: "intersecting known spans",
      candidate: period("2024-01-03", "2024-01-08"),
      other: period("2024-01-01", "2024-01-05"),
    },
    {
      shape: "a known span reaching into a later known span",
      candidate: period("2024-01-01", "2024-01-05"),
      other: period("2024-01-05", "2024-01-09"),
    },
    {
      shape: "a start within another period's known span",
      candidate: period("2024-01-03"),
      other: period("2024-01-01", "2024-01-05"),
    },
    {
      shape: "a start on another period's known end",
      candidate: period("2024-01-05"),
      other: period("2024-01-01", "2024-01-05"),
    },
    {
      shape: "a shared start with unknown ends",
      candidate: period("2024-01-01"),
      other: period("2024-01-01"),
    },
    {
      shape: "a shared start with known ends",
      candidate: period("2024-01-01", "2024-01-02"),
      other: period("2024-01-01", "2024-01-06"),
    },
    {
      shape: "a recorded end reaching a later start after it was unknown",
      candidate: period("2024-01-01", "2024-01-20"),
      other: period("2024-01-20"),
    },
  ])("$shape is a conflict naming the other period", ({ candidate, other }) => {
    const others = [period("2023-06-01", "2023-06-04"), other];
    expect(checkPeriodOverlap(candidate, others)).toEqual({
      kind: "conflict",
      conflicts: [other],
    });
  });

  test.each([
    {
      shape: "an unknown end does not extend past its start",
      candidate: period("2024-01-02"),
      other: period("2024-01-01"),
    },
    {
      shape: "an end the day before the next start",
      candidate: period("2024-01-01", "2024-01-19"),
      other: period("2024-01-20"),
    },
  ])("$shape is accepted", ({ candidate, other }) => {
    const result = checkPeriodOverlap(candidate, [other]);
    expect(result).toEqual({ kind: "accepted", period: candidate });
  });

  test("names exactly every period whose overlap span meets the candidate's", async () => {
    await fc.assert(
      fc.property(
        periodPlacements(),
        fc.array(periodPlacements(), { maxLength: 12 }),
        (candidateAt, othersAt) => {
          const others = othersAt.map(periodAt);
          const expected = others.filter((_, index) => {
            const otherAt = othersAt[index];
            return otherAt !== undefined && intersects(candidateAt, otherAt);
          });
          const result = checkPeriodOverlap(periodAt(candidateAt), others);
          const conflicts = result.kind === "conflict" ? result.conflicts : [];
          expect(result.kind).toBe(
            expected.length === 0 ? "accepted" : "conflict",
          );
          expect(conflicts).toHaveLength(expected.length);
          conflicts.forEach((conflict, index) => {
            expect(conflict).toBe(expected[index]);
          });
        },
      ),
    );
  });

  test("recording an end where it was unknown names every later period it reaches", async () => {
    await fc.assert(
      fc.property(
        periodHistories(2, 8),
        fc.nat(),
        fc.integer({ min: 0, max: 400 }),
        (history, pick, length) => {
          const unknownEnds = history
            .slice(0, -1)
            .flatMap((entry, at) => (entry.end === undefined ? [at] : []));
          fc.pre(unknownEnds.length > 0);
          const index = unknownEnds[pick % unknownEnds.length] ?? 0;
          const startOffset = history[index]?.at.startOffset ?? 0;
          const endOffset = startOffset + length;
          const candidate = periodAt({ startOffset, endOffset });
          const reached = history.filter(
            (other, at) => at > index && other.at.startOffset <= endOffset,
          );
          expect(
            checkPeriodOverlap(
              candidate,
              history.filter((_, at) => at !== index),
            ),
          ).toEqual(
            reached.length === 0
              ? { kind: "accepted", period: candidate }
              : { kind: "conflict", conflicts: reached },
          );
        },
      ),
    );
  });

  test("accepting a later period returns it unchanged and leaves every earlier end as it was", async () => {
    await fc.assert(
      fc.property(
        periodHistories(1, 8),
        fc.integer({ min: 1, max: 60 }),
        fc.option(fc.integer({ min: 0, max: 10 }), { nil: undefined }),
        (history, after, length) => {
          const snapshot = history.map((entry) => ({ ...entry }));
          const last = history.at(-1);
          if (last === undefined) {
            return;
          }
          const startOffset = occupiedOffsets(last.at).last + after;
          const candidate = Object.freeze(
            periodAt(
              length === undefined
                ? { startOffset }
                : { startOffset, endOffset: startOffset + length },
            ),
          );
          const result = checkPeriodOverlap(
            candidate,
            history.map((entry) => Object.freeze(entry)),
          );
          expect(result).toEqual({ kind: "accepted", period: candidate });
          expect(result.kind === "accepted" ? result.period : result).toBe(
            candidate,
          );
          expect(history).toEqual(snapshot);
          history.forEach((entry, index) => {
            expect("end" in entry).toBe(snapshot[index]?.end !== undefined);
          });
        },
      ),
    );
  });

  test("a conflict carries only the existing periods, never an adjusted one", async () => {
    await fc.assert(
      fc.property(
        periodPlacements(),
        fc.array(periodPlacements(), { minLength: 1, maxLength: 12 }),
        (candidateAt, othersAt) => {
          const others = othersAt.map((at) => Object.freeze(periodAt(at)));
          const snapshot = others.map((entry) => ({ ...entry }));
          const result = checkPeriodOverlap(periodAt(candidateAt), others);
          expect(others).toEqual(snapshot);
          const conflict =
            result.kind === "conflict"
              ? result
              : { kind: "conflict", conflicts: [] };
          expect(Object.keys(conflict).sort()).toEqual(["conflicts", "kind"]);
          for (const period of conflict.conflicts) {
            expect(others).toContain(period);
          }
        },
      ),
    );
  });
});
