import { gapId, historyIntervals } from "@bloom/domain";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
  type PeriodDates,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { Calendar } from "./calendar.tsx";
import { useHistory } from "./history.ts";

function ShownCalendar({ account }: { readonly account: AccountSession }) {
  return <Calendar account={account} history={useHistory(account)} />;
}

const months = ["September", "October", "November", "December", "January"];
const october: PeriodDates = ["2026-10-02", "2026-10-06"];
const december: PeriodDates = ["2026-12-01", "2026-12-05"];
const question = "Don’t remember the dates?";
const removal = "Remove this mark?";
const offered = `PeriodNone recordedRecord period${question}`;
const marked = (time: string) =>
  `PeriodNone recordedRecord period?Incomplete history${time}Remove mark`;

async function openCalendar(
  periods: readonly PeriodDates[] = [october, december],
) {
  const device = { failing: false };
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  for (const period of periods) await recordPeriodForTest(account, period);
  const view = renderComponent(
    <MemoryRouter>
      <main>
        <ShownCalendar account={account} />
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Previous month" });
  const tap = async (name: string | RegExp) => {
    const top = screen.queryAllByRole("dialog").at(-1) ?? document.body;
    await view.user.click(await within(top).findByRole("button", { name }));
  };
  let shown = months.indexOf("December");
  const show = async (name: string) => {
    const month = months.indexOf(name);
    for (; shown > month; shown--) await tap("Previous month");
    for (; shown < month; shown++) await tap("Next month");
  };
  const visit = async (day: string) => {
    if (screen.queryByRole("dialog")) await tap("Done");
    await show(day.split(" ")[0] ?? "");
    const name = new RegExp(`, ${day}(,|$)`);
    if (!screen.queryByRole("button", { name, pressed: true })) await tap(name);
    await tap(name);
  };
  const interval = async (index: number) => {
    const read = await account.readPeriods();
    if (read.kind !== "read") throw new Error(read.kind);
    const anchor = historyIntervals(read.value.map(({ id }) => id))[index];
    if (!anchor) throw new Error(`no time ${String(index)} in the history`);
    return anchor;
  };
  const mark = async (index = 1) =>
    commitForTest(account.markHistoryGap({ anchor: await interval(index) }));
  const unmark = async () =>
    commitForTest(account.removeHistoryGap({ id: gapId(await interval(1)) }));
  return { ...view, account, device, tap, show, visit, mark, unmark };
}

const card = () =>
  screen.getByRole("region", { name: "Period", hidden: true }).textContent;
const sheet = (name: string) => screen.findByRole("dialog", { name });
const alertText = async () => (await screen.findByRole("alert")).textContent;

test.each<{
  time: string;
  periods?: readonly PeriodDates[];
  day: string;
  asks: string;
  others: readonly string[];
  shows: string;
}>([
  {
    time: "between two periods",
    day: "November 14",
    asks: "If you had a period between October 7 and November 30, mark that time as incomplete. Bloom won’t count it as one cycle.",
    others: ["October 7", "November 30"],
    shows: "Oct 7 to Nov 30",
  },
  {
    time: "before the earliest period",
    day: "September 20",
    asks: "If you had periods before October 2, mark that time as incomplete. No dates needed.",
    others: ["September 1", "October 1"],
    shows: "Before Oct 2",
  },
  {
    time: "after the latest period",
    day: "December 22",
    asks: "If you had a period after December 5, mark that time as incomplete. No dates needed.",
    others: ["December 6"],
    shows: "After Dec 5",
  },
  {
    time: "of one day",
    periods: [october, ["2026-10-08", "2026-10-12"]],
    day: "October 7",
    asks: "If you had a period on October 7, mark that time as incomplete. Bloom won’t count it as one cycle.",
    others: [],
    shows: "Oct 7",
  },
  {
    time: "after a period whose last day is unknown",
    periods: [["2026-10-02"], december],
    day: "October 3",
    asks: "If you had a period between October 3 and November 30, mark that time as incomplete. Bloom won’t count it as one cycle.",
    others: ["November 30"],
    shows: "Oct 3 to Nov 30",
  },
])(
  "the time $time is asked about without dates and marked on each of its days",
  async ({ periods, day, asks, others, shows }) => {
    const { tap, visit, expectAccessible } = await openCalendar(periods);
    await visit(day);
    expect(card()).toBe(offered);
    await tap(question);
    expect((await sheet(question)).textContent).toBe(
      `${question}${asks}Mark as incompleteCancel`,
    );
    await expectAccessible();
    await tap("Mark as incomplete");

    expect(await screen.findByText("Incomplete history")).toBeDefined();
    expect(await screen.findByText("Saved")).toBeDefined();
    expect(screen.queryByRole("dialog", { name: question })).toBeNull();
    expect(card()).toBe(marked(shows));
    await expectAccessible();
    for (const other of others) {
      await visit(other);
      expect(card()).toBe(marked(shows));
    }
  },
);

test("a future day shows neither the question nor the mark", async () => {
  const { tap, visit } = await openCalendar();
  const future =
    "PeriodNone recordedYou can log this day or record a period from December 23.";
  await visit("December 23");
  expect(card()).toBe(future);
  await visit("December 22");
  await tap(question);
  await tap("Mark as incomplete");
  await screen.findByText("Incomplete history");
  await visit("December 23");
  expect(card()).toBe(future);
});

test.each<{ of: string; periods: readonly PeriodDates[]; day: string }>([
  { of: "without a recorded period", periods: [], day: "December 10" },
  { of: "in a period", periods: [october, december], day: "December 3" },
])("a day $of offers no question", async ({ periods, day }) => {
  const { visit } = await openCalendar(periods);
  await visit(day);
  expect(card()).not.toContain(question);
});

test.each([
  {
    names: "a time of several days",
    periods: [october, december],
    day: "November 14",
    line: "Bloom will treat October 7 to November 30 as complete again.",
  },
  {
    names: "the time before the earliest period",
    periods: [october],
    day: "September 20",
    line: "Bloom will treat the time before October 2 as complete again.",
  },
  {
    names: "the time after the latest period",
    periods: [december],
    day: "December 10",
    line: "Bloom will treat the time after December 5 as complete again.",
  },
])("removing names $names", async ({ periods, day, line }) => {
  const { tap, visit, expectAccessible } = await openCalendar(periods);
  await visit(day);
  await tap(question);
  await tap("Mark as incomplete");
  await screen.findByText("Incomplete history");
  await tap("Remove mark");
  expect((await sheet(removal)).textContent).toBe(
    `${removal}${line}Remove markCancel`,
  );
  await expectAccessible();
});

test("a failed mark keeps the sheet open, and Retry marks the time", async () => {
  const { device, tap, visit } = await openCalendar();
  await visit("November 14");
  await tap(question);
  device.failing = true;
  await tap("Mark as incomplete");
  expect(await alertText()).toBe(
    "!Not savedThis time isn’t marked yet. Try again.",
  );
  expect(card()).toBe(offered);

  device.failing = false;
  await tap("Retry");
  await screen.findByText("Incomplete history");
  expect(screen.queryByRole("dialog", { name: question })).toBeNull();
});

test("a failed removal keeps the sheet open, and Retry removes the mark", async () => {
  const { device, mark, tap, visit } = await openCalendar();
  await mark();
  await visit("November 14");
  await tap("Remove mark");
  device.failing = true;
  await tap("Remove mark");
  expect(await alertText()).toBe(
    "!Not removedThis time is still marked. Try again.",
  );
  expect(card()).toBe(marked("Oct 7 to Nov 30"));

  device.failing = false;
  await tap("Retry");
  await screen.findByRole("button", { name: question });
  expect(screen.getByText("Saved")).toBeDefined();
  expect(card()).toBe(offered);
});

test.each([
  { way: "Cancel", isPress: false },
  { way: "a press outside", isPress: true },
])(
  "$way closes either sheet and leaves the time as it was",
  async ({ isPress }) => {
    const { mark, tap, user, visit } = await openCalendar();
    const leave = async (name: string) => {
      const opened = await sheet(name);
      if (isPress) await user.click(opened.parentElement ?? opened);
      else await tap("Cancel");
      expect(screen.queryByRole("dialog", { name })).toBeNull();
    };
    await visit("November 14");
    await tap(question);
    await leave(question);
    expect(card()).toBe(offered);

    await mark();
    await tap("Remove mark");
    await leave(removal);
    expect(card()).toBe(marked("Oct 7 to Nov 30"));
  },
);

test.each<{
  change: string;
  isMarked: boolean;
  elsewhere: (view: Awaited<ReturnType<typeof openCalendar>>) => Promise<void>;
  action: string;
  detail: string;
  after: string;
}>([
  {
    change: "marking a time already marked",
    isMarked: false,
    elsewhere: ({ mark }) => mark(),
    action: "Mark as incomplete",
    detail: "Nothing was saved. Cancel to see the change.",
    after: marked("Oct 7 to Nov 30"),
  },
  {
    change: "marking a time that a new period divided",
    isMarked: false,
    elsewhere: ({ account }) =>
      recordPeriodForTest(account, ["2026-10-20", "2026-10-24"]),
    action: "Mark as incomplete",
    detail: "Nothing was saved. Cancel to see the change.",
    after: offered,
  },
  {
    change: "removing a mark already removed",
    isMarked: true,
    elsewhere: ({ unmark }) => unmark(),
    action: "Remove mark",
    detail: "Nothing was removed. Cancel to see the change.",
    after: offered,
  },
])(
  "$change in another tab says so and offers no Retry",
  async ({ isMarked, elsewhere, action, detail, after }) => {
    const view = await openCalendar();
    if (isMarked) await view.mark();
    await view.visit("November 14");
    await view.tap(isMarked ? "Remove mark" : question);
    await elsewhere(view);
    await view.tap(action);

    expect(await alertText()).toBe(
      `!Your history changed in another tab${detail}`,
    );
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    await view.tap("Cancel");
    expect(card()).toBe(after);
  },
);

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

function shownCues() {
  const cells = within(
    screen.getByRole("list", { name: / 2026$/ }),
  ).getAllByRole("listitem");
  const numbered = (matches: (cell: HTMLElement) => boolean) =>
    cells.flatMap((cell, index) => (matches(cell) ? [index + 1] : []));
  return {
    outlines: cells.flatMap((cell, index) =>
      Array.from(
        cell.querySelectorAll<HTMLElement>("[style*=width]"),
        (line) => [index + 1, index + parseFloat(line.style.width) / 100],
      ),
    ),
    questions: numbered((cell) => cell.textContent.includes("?")),
    named: numbered(
      (cell) =>
        within(cell).queryByRole("button", { name: /, incomplete history/ }) !==
        null,
    ),
  };
}

test.each<{
  gap: string;
  periods?: readonly PeriodDates[];
  marks: readonly number[];
  month: string;
  outlines: readonly (readonly [number, number])[];
  questions: readonly number[];
  named: readonly number[];
}>([
  {
    gap: "over a whole month",
    marks: [1],
    month: "November",
    outlines: [
      [1, 1],
      [2, 8],
      [9, 15],
      [16, 22],
      [23, 29],
      [30, 30],
    ],
    questions: [1],
    named: range(1, 30),
  },
  {
    gap: "after the latest period",
    marks: [2],
    month: "December",
    outlines: [
      [6, 6],
      [7, 13],
      [14, 20],
      [21, 22],
    ],
    questions: [6],
    named: range(6, 22),
  },
  {
    gap: "after a period whose last day is unknown",
    periods: [october, ["2026-12-03"]],
    marks: [2],
    month: "December",
    outlines: [
      [4, 6],
      [7, 13],
      [14, 20],
      [21, 22],
    ],
    questions: [4],
    named: range(4, 22),
  },
  {
    gap: "on both sides of a period",
    marks: [0, 1],
    month: "October",
    outlines: [
      [1, 1],
      [7, 11],
      [12, 18],
      [19, 25],
      [26, 31],
    ],
    questions: [1, 7],
    named: [1, ...range(7, 31)],
  },
])(
  "Calendar outlines a gap $gap along each week, with one ? and a name for each day",
  async ({ periods, marks, month, outlines, questions, named }) => {
    const view = await openCalendar(periods);
    for (const index of marks) await view.mark(index);
    await view.show(month);

    await screen.findByRole("button", {
      name: new RegExp(
        `, ${month} ${String(named.at(-1))},.* incomplete history$`,
      ),
    });
    expect(shownCues()).toEqual({ outlines, questions, named });
    await view.expectAccessible();
  },
);

test("spotting stays under its day beside a ?", async () => {
  const view = await openCalendar();
  await view.mark(2);
  await commitForTest(
    view.account.setObservationField({
      date: "2026-12-06",
      field: "spotting",
      value: "spotting-noticed",
    }),
  );

  const day = await screen.findByRole("button", {
    name: "Sunday, December 6, incomplete history, spotting",
  });
  expect(day.textContent).toContain("?");
  expect(day.querySelectorAll("svg")).toHaveLength(1);
});

const askUnderMonth = () => screen.queryByRole("button", { name: question });
const emptyMonthLine = () => askUnderMonth()?.parentElement?.textContent;

test.each<{
  case: string;
  periods: readonly PeriodDates[];
  marks?: readonly number[];
  month: string;
  line?: string;
}>([
  {
    case: "a month between two periods",
    periods: [october, december],
    month: "November",
    line: `No period recorded in November.${question}`,
  },
  {
    case: "a month before the earliest period",
    periods: [october, december],
    month: "September",
    line: `No period recorded in September.${question}`,
  },
  {
    case: "a past month after the latest period",
    periods: [october],
    month: "November",
    line: `No period recorded in November.${question}`,
  },
  {
    case: "an empty month in a gap",
    periods: [october, december],
    marks: [1],
    month: "November",
  },
  {
    case: "a past month with a period",
    periods: [october, december],
    month: "October",
  },
  {
    case: "a past month in which a period only ends",
    periods: [["2026-10-29", "2026-11-02"], december],
    month: "November",
  },
  { case: "the current month", periods: [october], month: "December" },
  { case: "a future month", periods: [october], month: "January" },
  { case: "no recorded period", periods: [], month: "November" },
])(
  "the line under $case offers the question only for a past, empty, unmarked month",
  async ({ periods, marks = [], month, line }) => {
    const view = await openCalendar(periods);
    for (const index of marks) await view.mark(index);
    await view.show(month);
    const ending = marks.length > 0 ? ", incomplete history$" : "(, period)?$";
    await screen.findByRole("button", {
      name: new RegExp(`, ${month} 1${ending}`),
    });
    expect(emptyMonthLine()).toBe(line);
    await view.expectAccessible();
  },
);

test.each<{
  time: string;
  periods: readonly PeriodDates[];
  month: string;
  asks: string;
}>([
  {
    time: "between two periods",
    periods: [october, december],
    month: "November",
    asks: "If you had a period between October 7 and November 30, mark that time as incomplete. Bloom won’t count it as one cycle.",
  },
  {
    time: "before the earliest period",
    periods: [october, december],
    month: "September",
    asks: "If you had periods before October 2, mark that time as incomplete. No dates needed.",
  },
  {
    time: "after the latest period",
    periods: [october],
    month: "November",
    asks: "If you had a period after October 6, mark that time as incomplete. No dates needed.",
  },
])(
  "the line under a month $time asks about that time, and marking puts the cue in its place",
  async ({ periods, month, asks }) => {
    const { expectAccessible, show, tap } = await openCalendar(periods);
    await show(month);
    await tap(question);
    expect((await sheet(question)).textContent).toBe(
      `${question}${asks}Mark as incompleteCancel`,
    );
    await expectAccessible();
    await tap("Mark as incomplete");

    const firstDay = await screen.findByRole("button", {
      name: new RegExp(`, ${month} 1, incomplete history$`),
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(askUnderMonth()).toBeNull();
    expect(shownCues().questions).toEqual([1]);
    expect(screen.getByRole("status").textContent).toBe("Saved");
    expect(document.activeElement).toBe(firstDay);
  },
);

test("Cancel under an empty month leaves the time unmarked and returns to the action", async () => {
  const { show, tap } = await openCalendar();
  await show("November");
  await tap(question);
  await tap("Cancel");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(askUnderMonth());
  expect(emptyMonthLine()).toBe(`No period recorded in November.${question}`);
  expect(shownCues().named).toEqual([]);
  expect(screen.getByRole("status").textContent).toBe("");
});

test("cancelling after another tab marked the time leaves focus on the month's first day", async () => {
  const { mark, show, tap } = await openCalendar();
  await show("November");
  await tap(question);
  await mark();
  const firstDay = await screen.findByRole("button", {
    name: "Sunday, November 1, incomplete history",
    hidden: true,
  });
  await tap("Cancel");
  expect(document.activeElement).toBe(firstDay);
});
