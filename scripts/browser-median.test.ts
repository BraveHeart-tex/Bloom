import { expect, test } from "vitest";
import { checkMedians } from "./browser-median.ts";

function measuring(...runs: readonly Record<string, number>[]) {
  const left = [...runs];
  return () =>
    Object.entries(left.shift() ?? {}).map(([name, duration]) => ({
      name,
      duration,
    }));
}

test("fails a test whose median over five runs is over 5 s, naming it, the median and the limit", () => {
  expect(
    checkMedians(
      measuring(
        { slow: 5_300, quick: 900 },
        { slow: 4_000, quick: 900 },
        { slow: 5_200, quick: 900 },
        { slow: 9_000, quick: 900 },
        { slow: 4_100, quick: 900 },
      ),
    ),
  ).toEqual({
    status: 1,
    stderr:
      "Browser tests whose median over 5 runs is over the limit (docs/agents/testing.md):\n  slow: median 5.20s, over the browser test limit of 5.00s",
  });
});

test("passes when one run of five is over 5 s and the median is at the limit", () => {
  expect(
    checkMedians(
      measuring(
        { shell: 5_000 },
        { shell: 9_000 },
        { shell: 5_000 },
        { shell: 4_000 },
        { shell: 4_000 },
      ),
    ).status,
  ).toBe(0);
});

test("fails when a run timed no test", () => {
  expect(() =>
    checkMedians(measuring({ shell: 1_000 }, {}, { shell: 1_000 })),
  ).toThrow("Run 2 of 5 timed no browser test");
});
