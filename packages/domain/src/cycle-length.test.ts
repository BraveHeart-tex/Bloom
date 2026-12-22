import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { cycleLengths } from "./index";
import { day } from "./test-support/calendar-dates";
import { gappedHistories } from "./test-support/periods";

describe("cycle length", () => {
  test("is exactly the start-to-start day count of every consecutive interval holding no gap", async () => {
    await fc.assert(
      fc.property(
        gappedHistories(),
        ({ ordered, periods, gaps, gappedIntervals }) => {
          const expected = ordered.slice(1).flatMap((later, index) => {
            const earlier = ordered[index];
            if (earlier === undefined || gappedIntervals.has(index)) {
              return [];
            }
            return [
              {
                from: earlier.start,
                to: later.start,
                days: later.at.startOffset - earlier.at.startOffset,
              },
            ];
          });
          expect(cycleLengths(periods, gaps)).toEqual(expected);
        },
      ),
    );
  });

  test("counts calendar days from one start to the next", () => {
    expect(
      cycleLengths(
        [
          { id: "b", start: day("2024-02-26") },
          { id: "a", start: day("2024-01-29") },
          { id: "c", start: day("2024-03-25") },
        ],
        [],
      ),
    ).toEqual([
      { from: "2024-01-29", to: "2024-02-26", days: 28 },
      { from: "2024-02-26", to: "2024-03-25", days: 28 },
    ]);
  });

  test("open boundary intervals and gap intervals yield none", () => {
    const periods = [
      { id: "a", start: day("2024-01-01") },
      { id: "b", start: day("2024-03-01") },
      { id: "c", start: day("2024-03-29") },
    ];
    expect(
      cycleLengths(periods, [
        { anchor: { kind: "before-earliest", earliest: "a" } },
        { anchor: { kind: "between", earlier: "a", later: "b" } },
        { anchor: { kind: "after-latest", latest: "c" } },
      ]),
    ).toEqual([{ from: "2024-03-01", to: "2024-03-29", days: 28 }]);
    expect(cycleLengths([{ id: "a", start: day("2024-01-01") }], [])).toEqual(
      [],
    );
    expect(cycleLengths([], [])).toEqual([]);
  });
});
