import { addDays, gapId } from "@bloom/domain";
import type { GapAnchor } from "@bloom/domain";
import { day } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderComponent } from "../test-support/render-component.ts";
import { Insights } from "./insights.tsx";

type Dates = readonly [start: string, end?: string];

const show = (periods: readonly Dates[], gaps: readonly GapAnchor[] = []) =>
  renderComponent(
    <Insights
      account={{ today: () => day("2026-12-22") }}
      history={{
        periods: {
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
        },
      }}
    />,
  );

const recent = () => screen.getByRole("region", { name: "Recent periods" });

const linesOf = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((line) => {
      const [dates, words, bar, cycleDays] = line.children;
      const [first, second] = bar?.children ?? [];
      const period = second ?? first;
      const cycle = second && first;
      return {
        dates: dates?.textContent,
        words: words?.textContent,
        periodDays: period?.textContent,
        cycleDays: cycleDays?.textContent,
        cycleBar:
          cycle &&
          (cycle.classList.contains("border-dotted")
            ? "dotted"
            : cycle.getAttribute("style")),
      };
    });

const recentLines = () => linesOf(within(recent()).getByRole("list"));

const year2026: readonly Dates[] = [
  ["2026-06-14"],
  ["2026-07-11", "2026-07-15"],
  ["2026-08-10", "2026-08-13"],
  ["2026-09-05", "2026-09-10"],
  ["2026-10-07", "2026-10-11"],
  ["2026-11-09", "2026-11-13"],
  ["2026-12-08", "2026-12-12"],
];
const septemberGap: GapAnchor = {
  kind: "between",
  earlier: "p4",
  later: "p5",
};

test("Recent periods lists the latest 3, newest first, with period days and the days to the next start", async () => {
  const { expectAccessible } = show(year2026.toReversed());
  expect(recentLines()).toMatchObject([
    {
      dates: "Dec 8 to 12",
      words: "period of 5 days",
      periodDays: "5",
      cycleDays: "",
      cycleBar: undefined,
    },
    {
      dates: "Nov 9 to 13",
      words: "period of 5 days, 29 days from start to start",
      periodDays: "5",
      cycleDays: "29",
    },
    {
      dates: "Oct 7 to 11",
      words: "period of 5 days, 33 days from start to start",
      periodDays: "5",
      cycleDays: "33",
    },
  ]);
  expect(recent().textContent).toMatch(/PeriodCycle$/);
  await expectAccessible();
});

test("a period with an unknown end shows its start and ?, and no end, duration or ongoing", () => {
  show([["2026-12-08"]]);
  expect(recentLines()).toEqual([
    {
      dates: "Dec 8",
      words: "no end date",
      periodDays: "?",
      cycleDays: "",
      cycleBar: undefined,
    },
  ]);
  expect(recent().textContent).toMatch(/PeriodCycleNo end date$/);
  expect(recent().textContent).not.toMatch(/ongoing/i);
});

test("an interval that holds a gap shows a dotted bar and ?, also after the latest start", () => {
  show(year2026.slice(3, 5), [
    { kind: "between", earlier: "p1", later: "p2" },
    { kind: "after-latest", latest: "p2" },
  ]);
  const gap = {
    cycleBar: "dotted",
    cycleDays: "?",
  };
  expect(recentLines()).toMatchObject([
    { ...gap, words: "period of 5 days, then a history gap" },
    { ...gap, words: "period of 6 days, then a history gap" },
  ]);
  expect(recent().textContent).toMatch(/PeriodCycleHistory gap$/);
});

test.each([
  { longest: 48, widths: ["width: 100%;", "width: 50%;"] },
  { longest: 28, widths: ["width: 80%;", "width: 68.57"] },
])(
  "with a longest cycle of $longest days, bars share a scale of at least 35 days",
  ({ longest, widths }) => {
    const first = day("2026-06-01");
    const second = addDays(first, longest);
    show([[first], [second], [addDays(second, 24)]]);
    const [, shorter, longer] = recentLines();
    expect(longer?.cycleBar).toBe(widths[0]);
    expect(shorter?.cycleBar).toContain(widths[1]);
  },
);

test("See all is absent with 3 periods", () => {
  show(year2026.slice(4));
  expect(recentLines()).toHaveLength(3);
  expect(screen.queryByRole("button", { name: "See all" })).toBeNull();
});

test("See all opens every period of the only year, with no year buttons", async () => {
  const { user, expectAccessible } = show(year2026, [septemberGap]);
  await user.click(screen.getByRole("button", { name: "See all" }));
  const sheet = within(screen.getByRole("dialog", { name: "All periods" }));
  expect(sheet.getByRole("status").textContent).toBe("2026");
  expect(
    linesOf(sheet.getByRole("list")).map(({ dates, periodDays, cycleDays }) =>
      [dates, periodDays, cycleDays].join("|"),
    ),
  ).toEqual([
    "Dec 8 to 12|5|",
    "Nov 9 to 13|5|29",
    "Oct 7 to 11|5|33",
    "Sep 5 to 10|6|?",
    "Aug 10 to 13|4|26",
    "Jul 11 to 15|5|30",
    "Jun 14|?|27",
  ]);
  for (const mark of ["No end date", "History gap"])
    expect(sheet.getByText(mark)).toBeDefined();
  expect(sheet.queryByRole("button", { name: /year/ })).toBeNull();
  await expectAccessible();
  await user.click(sheet.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("Previous year and Next year move one recorded year at a time and stop at each end", async () => {
  const { user } = show([
    ["2024-12-20", "2024-12-24"],
    ["2025-12-10", "2025-12-14"],
    ["2026-01-08", "2026-01-12"],
    ["2026-02-06", "2026-02-10"],
  ]);
  await user.click(screen.getByRole("button", { name: "See all" }));
  const sheet = within(screen.getByRole("dialog", { name: "All periods" }));
  const previous = sheet.getByRole("button", { name: "Previous year" });
  const next = sheet.getByRole("button", { name: "Next year" });
  const shown = () => ({
    year: sheet.getByRole("status").textContent,
    dates: linesOf(sheet.getByRole("list")).map(({ dates }) => dates),
    stops: [previous, next].map(
      (button) => button.getAttribute("aria-disabled") === "true",
    ),
  });
  const latest = {
    year: "2026",
    dates: ["Feb 6 to 10", "Jan 8 to 12"],
    stops: [false, true],
  };
  const middle = {
    year: "2025",
    dates: ["Dec 10 to 14"],
    stops: [false, false],
  };
  expect(shown()).toEqual(latest);
  await user.click(previous);
  expect(shown()).toEqual(middle);
  expect(linesOf(sheet.getByRole("list"))[0]?.cycleDays).toBe("29");
  await user.click(previous);
  expect(shown()).toEqual({
    year: "2024",
    dates: ["Dec 20 to 24"],
    stops: [true, false],
  });
  expect(document.activeElement).toBe(previous);
  await user.click(next);
  expect(shown()).toEqual(middle);
  await user.click(next);
  expect(shown()).toEqual(latest);
});

test("with nothing recorded, Insights says so and shows no summary or history", async () => {
  const { expectAccessible } = show([]);
  const regions = screen.getAllByRole("region");
  expect(regions.map(({ textContent }) => textContent.trim())).toEqual([
    "No periods yetRecord your first from Today or Calendar.",
  ]);
  await expectAccessible();
});
