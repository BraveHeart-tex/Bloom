import { gapId } from "@bloom/domain";
import type { GapAnchor } from "@bloom/domain";
import { day } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderComponent } from "../test-support/render-component.ts";
import type { History } from "./history.ts";
import { Insights } from "./insights.tsx";

type Dates = readonly [start: string, end?: string];

const read = (
  periods: readonly Dates[],
  gaps: readonly GapAnchor[] = [],
): History["periods"] => ({
  kind: "read",
  value: {
    accountId: "account-test-1",
    dataRevision: 1,
    periods: periods.map(([start, end], index) => ({
      id: `p${String(index + 1)}`,
      revision: 1,
      start: day(start),
      ...(end !== undefined && { end: day(end) }),
    })),
    gaps: gaps.map((anchor) => ({ id: gapId(anchor), anchor })),
  },
});

const show = (periods: History["periods"], today = "2026-12-22") =>
  renderComponent(
    <Insights account={{ today: () => day(today) }} history={{ periods }} />,
  );

const itemsOf = (name: string) =>
  within(screen.getByRole("list", { name }))
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);

const region = (name: string) => screen.getByRole("region", { name });

const eightPeriods: readonly Dates[] = [
  ["2026-05-03", "2026-05-06"],
  ["2026-06-02", "2026-06-07"],
  ["2026-07-01", "2026-07-05"],
  ["2026-07-29"],
  ["2026-08-28"],
  ["2026-09-25"],
  ["2026-10-26"],
  ["2026-11-24", "2026-11-28"],
];

test("with seven eligible cycles, the chart shows the latest 6 by starting month and every average counts all its values", async () => {
  const { expectAccessible } = show(read(eightPeriods));

  expect(itemsOf("Recorded cycle lengths in days")).toEqual([
    "29Jun",
    "28Jul",
    "30Jul",
    "28Aug",
    "31Sep",
    "29Oct",
  ]);
  const cycles = region("Cycle length").textContent;
  expect(cycles).toContain("29days on average");
  expect(cycles).toContain("Average of 7 recorded cycles, from 28 to 31 days");
  expect(cycles).toContain("The chart shows the latest 6");
  expect(region("Period length").textContent).toContain(
    "5 daysAverage of 4, from 4 to 6 days",
  );
  expect(region("Periods logged").textContent).toContain("8Since May");
  await expectAccessible();
});

test("with six eligible cycles, no line says that the chart leaves cycles out", () => {
  show(read(eightPeriods.slice(1)));
  expect(itemsOf("Recorded cycle lengths in days")).toHaveLength(6);
  expect(screen.queryByText("The chart shows the latest 6")).toBeNull();
});

test.each([
  { periods: [], cycles: [] },
  { periods: [["2026-11-02", "2026-11-05"]] as const, cycles: [] },
  {
    periods: [
      ["2026-10-06", "2026-10-10"],
      ["2026-11-02", "2026-11-05"],
      ["2026-12-02"],
    ] as const,
    cycles: ["27 daysOct 6 to Nov 1", "30 daysNov 2 to Dec 1"],
  },
])(
  "with $cycles.length eligible cycles, it lists them and says when an average appears",
  async ({ periods, cycles }) => {
    const { expectAccessible } = show(read(periods));
    const section = within(region("Cycle length"));
    expect(
      section.queryAllByRole("listitem").map(({ textContent }) => textContent),
    ).toEqual(cycles);
    expect(
      section.getByText("An average appears after 3 cycles."),
    ).toBeDefined();
    expect(screen.queryByText(/on average|Average of/)).toBeNull();
    expect(
      screen.getByText(
        "Keep logging. More appears here as your history grows.",
      ),
    ).toBeDefined();
    await expectAccessible();
  },
);

test.each([
  { known: 0, text: undefined },
  { known: 1, text: "5 days1 period" },
  { known: 2, text: "5 and 4 days2 periods" },
  { known: 3, text: "5 daysAverage of 3, from 4 to 6 days" },
])(
  "with $known known period lengths, Period length follows its own count",
  ({ known, text }) => {
    const periods = [
      ["2026-10-06", "2026-10-10"],
      ["2026-11-02", "2026-11-05"],
      ["2026-12-02", "2026-12-07"],
    ] as const;
    show(
      read(
        periods.map(([start, end], index) =>
          index < known ? [start, end] : [start],
        ),
      ),
    );
    expect(
      screen.queryByRole("region", { name: "Period length" })?.textContent,
    ).toBe(text && `Period length${text}`);
  },
);

test("Not counted lists every exclusion, newest first, with its dates and reason", async () => {
  const { expectAccessible } = show(
    read(
      [
        ["2025-11-20"],
        ["2025-12-20", "2025-12-24"],
        ["2026-01-19", "2026-01-23"],
        ["2026-02-18"],
      ],
      [
        { kind: "before-earliest", earliest: "p1" },
        { kind: "between", earlier: "p2", later: "p3" },
        { kind: "after-latest", latest: "p4" },
      ],
    ),
  );
  const gap = "Spans an incomplete history gap";
  const end = "Last day not recorded";
  expect(itemsOf("Not counted")).toEqual([
    `After Feb 18${gap}`,
    `Period from Feb 18${end}`,
    `Dec 20, 2025 to Jan 18${gap}`,
    `Before Nov 20, 2025${gap}`,
    `Period from Nov 20, 2025${end}`,
  ]);
  await expectAccessible();
});

test("Not counted lists a period until its last day passes, with its dates and last day", async () => {
  const { expectAccessible } = show(
    read([
      ["2027-01-01", "2027-01-04"],
      ["2026-12-03", "2026-12-06"],
    ]),
    "2027-01-03",
  );
  expect(itemsOf("Not counted")).toEqual([
    "Period from Jan 1 to Jan 4Last day is January 4",
  ]);
  await expectAccessible();
});

test("Not counted names a one-day period by its day", () => {
  show(read([["2026-12-22", "2026-12-22"]]));
  expect(itemsOf("Not counted")).toEqual([
    "Period on Dec 22Last day is December 22",
  ]);
});

test("Not counted is absent when every value counts", () => {
  show(read([["2026-11-02", "2026-11-05"]]));
  expect(screen.queryByText("Not counted")).toBeNull();
});

test("a failed read shows its message in place of Insights", () => {
  show({ kind: "storage-failed", code: "unavailable" });
  expect(screen.getByRole("alert")).toBeDefined();
  expect(screen.queryByRole("heading", { name: "Insights" })).toBeNull();
});
