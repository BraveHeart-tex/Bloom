import { webRoutes } from "@bloom/contracts/web-routes";
import { addDays, gapId } from "@bloom/domain";
import type { PredictionPolicies } from "@bloom/domain";
import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import {
  availablePolicies,
  expectedPeriodPolicies,
  unavailablePolicies,
} from "@bloom/domain/test-support/prediction-policies";
import { act, cleanup, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  type PeriodDates,
  openTestAccount,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { isUpdateHeld } from "../pwa/update-hold.ts";
import { renderComponent } from "../test-support/render-component.ts";
import { useHistory } from "./history.ts";
import { Today } from "./today.tsx";

function TodayTab({ account }: { readonly account: AccountSession }) {
  return <Today account={account} history={useHistory(account)} />;
}

const Path = () => <output hidden data-path={useLocation().pathname} />;

async function renderToday({
  today = "2026-12-19",
  periods = [],
  policies,
}: {
  today?: string;
  periods?: readonly PeriodDates[];
  policies?: PredictionPolicies;
} = {}) {
  const device = { clock: localClock(today, "12:00", "UTC"), failing: false };
  const { account, close } = await openTestAccount({
    ...(policies && { policies }),
    clock: {
      epochMilliseconds: () => device.clock.epochMilliseconds(),
      timeZone: () => "UTC",
    },
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  await commitForTest(account.closeOnboarding());
  for (const period of periods) await recordPeriodForTest(account, period);
  const rendered = renderComponent(
    <MemoryRouter>
      <main>
        <TodayTab account={account} />
        <Path />
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("button", {
    name: /^(Record (a new )?period|Log period|Change last day)$/,
  });
  const starts = async () => {
    const read = await account.readPeriods();
    return read.kind === "read"
      ? read.value.map(({ start, end }) => [start, end])
      : read.kind;
  };
  const tap = (name: string | RegExp) =>
    rendered.user.click(screen.getByRole("button", { name }));
  return { ...rendered, account, device, starts, tap };
}

function moveTo(device: { clock: ReturnType<typeof localClock> }, to: string) {
  device.clock = localClock(to, "12:00", "UTC");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

const headline = (name: string) =>
  screen.findByRole("heading", { level: 1, name });
const sheet = () => screen.queryByRole("dialog");
const chosenDay = () =>
  screen
    .getAllByRole("button", { pressed: true })
    .map((button) => button.getAttribute("aria-label"))
    .find((day) => day !== null);
const mainText = () =>
  screen
    .getByRole("main")
    .innerHTML.replace(/<[^>]*>/g, "")
    .trim();

const november: PeriodDates = ["2026-11-20", "2026-11-24"];

test("with no history, Today offers Record period and Calendar, and asks nothing else", async () => {
  const { expectAccessible } = await renderToday();

  expect(await headline("Hi, I’m Bloom")).toBeDefined();
  expect(
    screen.getAllByRole("button").map(({ textContent }) => textContent),
  ).toEqual(["Record period"]);
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual([webRoutes.calendar]);
  await expectAccessible();
});

test("60 days after a start whose last day is unknown, Today still shows only that start", async () => {
  const { expectAccessible } = await renderToday({
    today: "2026-08-18",
    periods: [["2026-06-19"]],
  });

  await headline("Your period started June 19");
  expect(mainText()).toBe(
    "Your period started June 19Last day not recorded yet.Add last dayRecord a new periodLog todayFlowSymptomsMood",
  );
  await expectAccessible();
});

test("the latest start is the one Today shows, whichever was recorded first", async () => {
  await renderToday({
    periods: [["2026-12-10"], ["2026-11-20", "2026-11-24"]],
  });

  expect(await headline("Your period started December 10")).toBeDefined();
});

test("the sheet opens on today, and saving shows the start, announces it and closes", async () => {
  const { tap, starts, expectAccessible } = await renderToday();
  await tap("Record period");
  expect(screen.getByRole("dialog", { name: "Record period" })).toBeDefined();
  expect(chosenDay()).toBe("Saturday, December 19, today");
  expect(screen.getByRole("status").textContent).toBe("");
  await expectAccessible();

  await tap("Save period");

  await headline("Your period started December 19");
  expect(sheet()).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Saved");
  expect(document.activeElement?.textContent).toBe("Record a new period");
  expect(await starts()).toEqual([["2026-12-19", undefined]]);
});

test("with a usual period length set, Record period opens with the last day filled in", async () => {
  const { account, tap } = await renderToday();
  await act(() => commitForTest(account.setUsualPeriodLength({ days: 5 })));
  await tap("Record period");

  expect(
    await screen.findByRole("button", { name: /^Last day ?December 23$/ }),
  ).toBeDefined();
});

test("Cancel saves nothing, and the sheet opens on today again", async () => {
  const { tap, starts } = await renderToday();
  await tap("Record period");
  await tap("Friday, December 18");
  await tap("Cancel");

  expect(sheet()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Record period");
  expect(await starts()).toEqual([]);
  await tap("Record period");
  expect(chosenDay()).toBe("Saturday, December 19, today");
});

test.each<{
  refused: string;
  periods: readonly PeriodDates[];
  open: string;
  taps: readonly (string | RegExp)[];
  marked: string;
  title: string;
  detail: string;
}>([
  {
    refused: "future",
    periods: [november],
    open: "Record period",
    taps: ["Monday, December 21"],
    marked: "First dayDecember 21!",
    title: "December 21 is in the future",
    detail: "Nothing was saved. Choose today or an earlier day.",
  },
  {
    refused: "recorded",
    periods: [november],
    open: "Record period",
    taps: ["Previous month", "Sunday, November 22"],
    marked: "First dayNovember 22!",
    title: "November 22 is in your period from November 20 to 24",
    detail: "Nothing was saved. Choose another day.",
  },
  {
    refused: "recorded across two months",
    periods: [["2026-11-28", "2026-12-02"]],
    open: "Record period",
    taps: ["Tuesday, December 1"],
    marked: "First dayDecember 1!",
    title: "December 1 is in your period from November 28 to December 2",
    detail: "Nothing was saved. Choose another day.",
  },
  {
    refused: "shared with a period whose last day is unknown",
    periods: [["2026-12-19"]],
    open: "Record a new period",
    taps: [],
    marked: "First dayDecember 19!",
    title: "This overlaps your period that started December 19",
    detail: "Nothing was saved. Choose another day.",
  },
  {
    refused: "earlier than a period its last day reaches",
    periods: [["2026-12-10"]],
    open: "Record a new period",
    taps: ["Tuesday, December 8", /^Last day/, "Saturday, December 12"],
    marked: "Last dayDecember 12!",
    title: "This overlaps your period that started December 10",
    detail: "Nothing was saved. Choose a day before December 10.",
  },
])(
  "a start $refused is refused in the sheet with the reason until another day is chosen",
  async ({ periods, open, taps, marked, title, detail }) => {
    const { tap, starts, expectAccessible } = await renderToday({ periods });
    const before = await starts();
    await tap(open);
    for (const name of taps) await tap(name);
    await tap("Save period");

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(title)).toBeDefined();
    expect(within(alert).getByText(detail)).toBeDefined();
    expect(
      within(screen.getByRole("group", { name: "Period dates" })).getByRole(
        "button",
        { pressed: true },
      ).textContent,
    ).toBe(marked);
    expect(screen.getByRole("button", { name: "Save period" })).toBeDefined();
    expect(sheet()).not.toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(await starts()).toEqual(before);
    await expectAccessible();

    await tap(/ 2$/);
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

test("a failed save keeps the day, and Retry saves it", async () => {
  const { tap, device, starts } = await renderToday();
  await tap("Record period");
  await tap("Friday, December 18");
  device.failing = true;
  await tap("Save period");

  const alert = await screen.findByRole("alert");
  expect(within(alert).getByText("Not saved")).toBeDefined();
  expect(
    within(alert).getByText("December 18 is still chosen. Try again."),
  ).toBeDefined();
  expect(chosenDay()).toBe("Friday, December 18");
  expect(screen.getByRole("status").textContent).toBe("");

  device.failing = false;
  await tap("Retry");
  await headline("Your period started December 18");
  expect(await starts()).toEqual([["2026-12-18", undefined]]);
});

test("a second tap on Save period while the first is saving records one start", async () => {
  const { user, tap, starts } = await renderToday();
  await tap("Record period");
  await user.dblClick(screen.getByRole("button", { name: "Save period" }));

  await headline("Your period started December 19");
  expect(sheet()).toBeNull();
  expect(await starts()).toHaveLength(1);
});

test("Record a new period records another start and leaves the earlier last day unknown", async () => {
  const { tap, starts } = await renderToday({ periods: [["2026-11-20"]] });
  await tap("Record a new period");
  await tap("Save period");

  await headline("Your period started December 19");
  expect(await starts()).toEqual([
    ["2026-11-20", undefined],
    ["2026-12-19", undefined],
  ]);
});

test("an earlier start than the recorded one leaves the latest on Today", async () => {
  const { tap, account } = await renderToday({ periods: [["2026-12-10"]] });
  await tap("Record a new period");
  await tap("Tuesday, December 1");
  await tap("Save period");

  expect(await screen.findByText("Saved")).toBeDefined();
  await headline("Your period started December 10");
  expect(await account.readPeriods()).toMatchObject({ value: { length: 2 } });
});

test("adding the last day shows the finished period and its length, announces it and closes", async () => {
  const { tap, starts, expectAccessible } = await renderToday({
    today: "2026-12-23",
    periods: [["2026-12-19"]],
  });
  await tap("Add last day");
  const dialog = screen.getByRole("dialog", { name: "When was the last day?" });
  expect(
    within(dialog).getByText("Your period started December 19."),
  ).toBeDefined();
  expect(chosenDay()).toBe("Wednesday, December 23, today");
  await expectAccessible();

  await tap("Tuesday, December 22");
  await tap("Save last day");

  await headline("Your last period December 19 to 22");
  expect(screen.getByText("4 days")).toBeDefined();
  expect(sheet()).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Saved");
  expect(document.activeElement?.textContent).toBe("Record period");
  expect(screen.queryByRole("button", { name: "Add last day" })).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
  expect(await starts()).toEqual([["2026-12-19", "2026-12-22"]]);
  await expectAccessible();
});

test("a period that ended on its first day is one date and 1 day", async () => {
  await renderToday({ periods: [["2026-12-18", "2026-12-18"]] });

  await headline("Your last period December 18");
  expect(screen.getByText("1 day")).toBeDefined();
});

test("Cancel leaves the last day unknown and returns to Add last day", async () => {
  const { tap, starts } = await renderToday({ periods: [["2026-12-10"]] });
  await tap("Add last day");
  await tap("Friday, December 18");
  await tap("Cancel");

  expect(sheet()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Add last day");
  expect(await starts()).toEqual([["2026-12-10", undefined]]);
});

test.each<{
  refused: string;
  start: string;
  elsewhere: readonly string[];
  taps: readonly string[];
  title: string;
  detail: string;
}>([
  {
    refused: "before the start",
    start: "2026-12-19",
    elsewhere: [],
    taps: ["Thursday, December 17"],
    title: "December 17 is before your period started",
    detail: "Nothing was saved. Choose December 19 or later.",
  },
  {
    refused: "more than 14 days ahead",
    start: "2026-12-19",
    elsewhere: [],
    taps: ["Next month", "Thursday, January 7"],
    title: "January 7 is too far ahead",
    detail: "Nothing was saved. Choose January 6 or earlier.",
  },
  {
    refused: "past later periods",
    start: "2026-12-04",
    elsewhere: ["2026-12-20", "2026-12-19"],
    taps: ["Monday, December 21"],
    title: "This overlaps your period that started December 19",
    detail: "Nothing was saved. Choose a day before December 19.",
  },
])(
  "a last day $refused is refused with the reason and changes nothing",
  async ({ start, elsewhere, taps, title, detail }) => {
    const { account, tap, starts, expectAccessible } = await renderToday({
      today: "2026-12-23",
      periods: [[start]],
    });
    await tap("Add last day");
    for (const later of elsewhere) await recordPeriodForTest(account, [later]);
    const before = await starts();
    for (const name of taps) await tap(name);
    await tap("Save last day");

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(title)).toBeDefined();
    expect(within(alert).getByText(detail)).toBeDefined();
    expect(screen.getByRole("button", { name: "Save last day" })).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(await starts()).toEqual(before);
    await expectAccessible();
  },
);

test("a period ended in another tab refuses the last day without Retry, and Cancel focuses Record period", async () => {
  const { account, tap, starts, expectAccessible } = await renderToday({
    today: "2026-12-23",
    periods: [["2026-12-19"]],
  });
  await tap("Add last day");
  const read = await account.readPeriods();
  if (read.kind !== "read") throw new Error(read.kind);
  for (const { id, revision } of read.value)
    await commitForTest(
      account.setPeriodEnd({
        id,
        expectedRevision: revision,
        end: "2026-12-21",
      }),
    );
  await screen.findByRole("heading", {
    level: 1,
    name: "Your last period December 19 to 21",
    hidden: true,
  });
  await tap("Save last day");

  const alert = await screen.findByRole("alert");
  expect(
    within(alert).getByText("Your period changed in another tab"),
  ).toBeDefined();
  expect(
    within(alert).getByText("Nothing was saved. Cancel to see its dates."),
  ).toBeDefined();
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  expect(await starts()).toEqual([["2026-12-19", "2026-12-21"]]);
  await expectAccessible();

  await tap("Cancel");
  expect(sheet()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Record period");
});

test("a last day that was not saved stays chosen, and Retry saves it", async () => {
  const { tap, device, starts } = await renderToday({
    today: "2026-12-23",
    periods: [["2026-12-19"]],
  });
  await tap("Add last day");
  await tap("Tuesday, December 22");
  device.failing = true;
  await tap("Save last day");

  const alert = await screen.findByRole("alert");
  expect(within(alert).getByText("Not saved")).toBeDefined();
  expect(
    within(alert).getByText("December 22 is still chosen. Try again."),
  ).toBeDefined();
  expect(chosenDay()).toBe("Tuesday, December 22");
  expect(screen.getByRole("status").textContent).toBe("");
  expect(await starts()).toEqual([["2026-12-19", undefined]]);

  device.failing = false;
  await tap("Retry");
  await headline("Your last period December 19 to 22");
  expect(screen.getByText("4 days")).toBeDefined();
});

test("a last day 15 days ahead is refused naming the latest day allowed, and a nearer one shows the period's dates", async () => {
  const { tap, starts, expectAccessible } = await renderToday({
    today: "2026-12-31",
  });
  await tap("Record period");
  await tap(/^Last day/);
  await tap("Next month");
  await tap("Friday, January 15");
  await tap("Save period");

  const alert = await screen.findByRole("alert");
  expect(within(alert).getByText("January 15 is too far ahead")).toBeDefined();
  expect(
    within(alert).getByText("Nothing was saved. Choose January 14 or earlier."),
  ).toBeDefined();
  expect(chosenDay()).toBe("Friday, January 15");
  expect(screen.getByRole("button", { name: /^Last day/ }).textContent).toBe(
    "Last dayJanuary 15!",
  );
  expect(await starts()).toEqual([]);
  await expectAccessible();

  await tap("Monday, January 4");
  expect(screen.queryByRole("alert")).toBeNull();
  await tap("Save period");

  await headline("Your period December 31 to January 4");
  expect(sheet()).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Saved");
  expect(document.activeElement?.textContent).toBe("Change last day");
  expect(await starts()).toEqual([["2026-12-31", "2027-01-04"]]);
});

test("through its last day a period shows only its dates, and from the next day it is the last period", async () => {
  const { device, expectAccessible } = await renderToday({
    today: "2026-12-31",
    periods: [
      ["2026-12-01", "2026-12-05"],
      ["2026-12-31", "2027-01-04"],
    ],
  });
  const showOn = (day: string) => {
    device.clock = localClock(day, "12:00", "UTC");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  };
  const ahead =
    "Your period December 31 to January 4Change last dayLog todayFlowSymptomsMood";
  expect(mainText()).toBe(ahead);
  await expectAccessible();

  showOn("2027-01-04");
  expect(mainText()).toBe(ahead);

  showOn("2027-01-05");
  expect(mainText()).toBe(
    "Your last period December 31 to January 45 daysRecord periodLog todayFlowSymptomsMood",
  );
});

test("Change last day opens on the recorded last day and saves the new one", async () => {
  const { tap, starts, expectAccessible } = await renderToday({
    today: "2026-12-31",
    periods: [["2026-12-31", "2027-01-04"]],
  });
  await tap("Change last day");
  const dialog = screen.getByRole("dialog", { name: "Change last day" });
  expect(
    within(dialog).getByText("Your period started December 31."),
  ).toBeDefined();
  expect(chosenDay()).toBe("Monday, January 4");
  await expectAccessible();

  await tap("Wednesday, January 6");
  await tap("Save last day");

  await headline("Your period December 31 to January 6");
  expect(sheet()).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Saved");
  expect(document.activeElement?.textContent).toBe("Change last day");
  expect(await starts()).toEqual([["2026-12-31", "2027-01-06"]]);
});

test("a new start after a finished period shows its last day as unknown", async () => {
  const { tap } = await renderToday({ periods: [november] });
  await headline("Your last period November 20 to 24");
  await tap("Record period");
  await tap("Save period");

  await headline("Your period started December 19");
  expect(screen.getByText("Last day not recorded yet.")).toBeDefined();
  expect(screen.getByRole("button", { name: "Add last day" })).toBeDefined();
});

test("a failed read shows its message, never an empty history", async () => {
  const { account, close } = await openTestAccount();
  onTestFinished(close);
  const { expectAccessible } = renderComponent(
    <TodayTab
      account={{
        ...account,
        observePeriods: (listener) => {
          listener({ kind: "storage-failed", code: "unavailable" });
          return () => undefined;
        },
      }}
    />,
  );

  expect(await headline("Bloom could not open its storage")).toBeDefined();
  expect(
    screen.getAllByRole("button").map(({ textContent }) => textContent),
  ).toEqual(["Reload"]);
  await expectAccessible();
});

test.each<{ periods: readonly PeriodDates[] }>([
  { periods: [["2026-11-20"]] },
  { periods: [["2026-11-20", "2026-11-24"]] },
])(
  "recorded history $periods offers exactly three logging tiles below the primary action",
  async ({ periods }) => {
    const { expectAccessible } = await renderToday({ periods });
    const logging = screen.getByRole("region", { name: "Log today" });
    expect(
      within(logging)
        .getAllByRole("button")
        .map(({ textContent }) => textContent),
    ).toEqual(["Flow", "Symptoms", "Mood"]);
    const primary = screen.getByRole("button", {
      name: periods[0]?.[1] ? "Record period" : "Add last day",
    });
    expect(
      primary.compareDocumentPosition(logging) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expectAccessible();
  },
);

test.each(["Flow", "Symptoms", "Mood"])(
  "closing today's logging returns focus to the %s tile",
  async (field) => {
    const { tap } = await renderToday({ periods: [november] });
    const tile = screen.getByRole("button", { name: field });
    await tap(field);
    expect(
      await screen.findByRole("dialog", { name: "Saturday, Dec 19" }),
    ).toBeDefined();
    await tap("Done");
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(tile);
  },
);

test("deleting the only period keeps today's logging open and closes to Record period", async () => {
  const { tap } = await renderToday({ periods: [["2026-12-19"]] });
  await tap("Flow");
  await tap("Edit");
  await tap("Delete period");
  await tap("Delete period");
  expect(await screen.findByText("None recorded")).toBeDefined();
  expect(
    screen.getByRole("dialog", { name: "Saturday, Dec 19" }),
  ).toBeDefined();
  await tap("Done");
  expect(await headline("Hi, I’m Bloom")).toBeDefined();
  expect(screen.queryByRole("region", { name: "Log today" })).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Record period" }),
  );
});

const october: PeriodDates = ["2026-10-03", "2026-10-07"];
const incompleteAfterLatest: PredictionPolicies = {
  ...availablePolicies,
  expectedPeriod: {
    ...availablePolicies.expectedPeriod,
    evaluate: ({ gaps }) => ({
      kind: "unavailable",
      reason: gaps.some(({ anchor }) => anchor.kind === "after-latest")
        ? "incomplete-history"
        : "output-not-enabled",
    }),
  },
};

test("Today says why there is no estimate as soon as history is marked incomplete, and stops once a period is recorded", async () => {
  const { account, expectAccessible } = await renderToday({
    periods: [october],
    policies: incompleteAfterLatest,
  });
  await headline("Your last period October 3 to 7");

  await act(() =>
    commitForTest(
      account.markHistoryGap({
        anchor: { kind: "after-latest", latest: "period-1" },
      }),
    ),
  );
  await headline("No estimate right now");
  expect(mainText()).toBe(
    "No estimate right nowYour history after October 7 is marked incomplete.Record periodReview history in CalendarLog todayFlowSymptomsMood",
  );
  await expectAccessible();

  await act(() =>
    commitForTest(
      account.recordPeriodStart({
        start: "2026-12-10",
        end: "2026-12-14",
        gapAnswers: {
          gapId: gapId({ kind: "after-latest", latest: "period-1" }),
          earlier: "complete",
          later: "complete",
        },
      }),
    ),
  );
  expect(await headline("Your last period December 10 to 14")).toBeDefined();
});

test("Review history in Calendar opens Calendar", async () => {
  const { user } = await renderToday({
    periods: [october],
    policies: unavailablePolicies("incomplete-history"),
  });
  await user.click(
    screen.getByRole("link", { name: "Review history in Calendar" }),
  );
  expect(document.querySelector("[data-path]")?.getAttribute("data-path")).toBe(
    webRoutes.calendar,
  );
});

test("while waiting for a period after contraception, Today gives that reason with Record period only", async () => {
  const { expectAccessible } = await renderToday({
    periods: [october],
    policies: unavailablePolicies("awaiting-period-after-contraception"),
  });
  await headline("No estimate right now");
  expect(mainText()).toBe(
    "No estimate right nowEstimates return once you record a period after stopping hormonal contraception.Record periodLog todayFlowSymptomsMood",
  );
  expect(screen.queryByRole("link")).toBeNull();
  await expectAccessible();
});

test.each<{ periods: readonly PeriodDates[]; name: string }>([
  { periods: [], name: "Hi, I’m Bloom" },
  { periods: [["2026-12-16"]], name: "Your period started December 16" },
  {
    periods: [["2026-12-16", "2026-12-20"]],
    name: "Your period December 16 to 20",
  },
])("$name comes before a missing estimate", async ({ periods, name }) => {
  await renderToday({
    periods,
    policies: unavailablePolicies("incomplete-history"),
  });
  expect(await headline(name)).toBeDefined();
});

test("when the forecast can't be read, Today still shows the last period", async () => {
  const { account, close } = await openTestAccount();
  onTestFinished(close);
  await commitForTest(account.closeOnboarding());
  await recordPeriodForTest(account, ["2026-08-03", "2026-08-07"]);
  renderComponent(
    <TodayTab
      account={{
        ...account,
        readForecast: () =>
          Promise.resolve({ kind: "storage-failed", code: "quota-exceeded" }),
      }}
    />,
  );
  expect(await headline("Your last period August 3 to 7")).toBeDefined();
});

type Basis = Parameters<typeof expectedPeriodPolicies>[1];

const expectedFrom = (
  start: string,
  basis: Basis = { kind: "starting-cycle", cycleLength: 28 },
) =>
  expectedPeriodPolicies(
    { start: day(start), end: addDays(day(start), 4) },
    basis,
  );
const latest: PeriodDates = ["2026-11-26", "2026-11-30"];
const weekDays = () =>
  within(screen.getByRole("list", { name: "This week" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector(".sr-only")?.textContent);

test("Today counts down to the expected period with its week, and Log period opens the Record period sheet", async () => {
  const { tap, expectAccessible } = await renderToday({
    today: "2026-12-22",
    periods: [latest],
    policies: expectedFrom("2026-12-24"),
  });

  await headline("Period in 2 days");
  expect(screen.getByText("Around December 24")).toBeDefined();
  expect(weekDays()).toEqual([
    "Tuesday, December 22, today",
    "Wednesday, December 23",
    "Thursday, December 24, period expected",
    "Friday, December 25, period expected",
    "Saturday, December 26, period expected",
    "Sunday, December 27, period expected",
    "Monday, December 28, period expected",
  ]);
  expect(screen.queryByText(/last period|may start/)).toBeNull();
  await expectAccessible();

  await tap("Log period");
  expect(screen.getByRole("dialog", { name: "Record period" })).toBeDefined();
});

const weekStrip = () =>
  within(screen.getByRole("list", { name: "This week" }))
    .getAllByRole("listitem")
    .map((item) => {
      const cell = item.querySelector("[data-strip]");
      if (!cell) return ".";
      if (cell.classList.contains("rounded-l-full")) return "(";
      return cell.classList.contains("rounded-r-full") ? ")" : "-";
    })
    .join("");

test.each([
  { start: "2026-12-23", strip: ".(---)." },
  { start: "2026-12-26", strip: "....(--" },
])(
  "on December 22, the strip for a period expected on $start is round only where it starts and ends",
  async ({ start, strip }) => {
    await renderToday({
      today: "2026-12-22",
      periods: [latest],
      policies: expectedFrom(start),
    });
    await screen.findByRole("list", { name: "This week" });

    expect(weekStrip()).toBe(strip);
  },
);

test.each([
  { start: "2027-01-03", name: "Period in 6 days", isShown: true },
  { start: "2027-01-04", name: "Period in 7 days", isShown: false },
])(
  "on December 28, the week strip for a period expected on $start is shown: $isShown",
  async ({ start, name, isShown }) => {
    await renderToday({
      today: "2026-12-28",
      periods: [latest],
      policies: expectedFrom(start),
    });

    await headline(name);
    expect(screen.queryByRole("list", { name: "This week" }) !== null).toBe(
      isShown,
    );
  },
);

test("Today counts down through the expected day, and from the next day counts the days late", async () => {
  const { device, tap, expectAccessible } = await renderToday({
    today: "2026-12-23",
    periods: [latest],
    policies: expectedFrom("2026-12-24"),
  });
  await headline("Period in 1 day");

  moveTo(device, "2026-12-24");
  await headline("Period expected today");
  expect(screen.queryByText(/^Around December/)).toBeNull();
  expect(screen.getByText("How this is estimated")).toBeDefined();
  expect(weekDays()[0]).toBe("Thursday, December 24, today, period expected");
  await expectAccessible();
  await tap("How this is estimated");
  expect(
    screen.getByRole("dialog", { name: "How this is estimated" }),
  ).toBeDefined();
  await tap("Done");

  expect(checkIn()).toBeNull();

  moveTo(device, "2026-12-25");
  await headline("Period 1 day late");
  expect(screen.getByText("Expected December 24")).toBeDefined();
  expect(checkIn()).not.toBeNull();
  expect(screen.queryByRole("list", { name: "This week" })).toBeNull();
  expect(
    screen.getByRole("button", { name: "How this is estimated" }),
  ).toBeDefined();
  await expectAccessible();

  moveTo(device, "2026-12-26");
  await headline("Period 2 days late");
  expect(screen.getByText("Expected December 24")).toBeDefined();
});

const checkIn = () =>
  screen.queryByRole("heading", { name: "Has your period started?" });
const notYet = () => screen.queryByRole("button", { name: "Not yet" });

function checkInRemoved() {
  const removed = Promise.withResolvers<undefined>();
  const observer = new MutationObserver(() => {
    if (checkIn() === null) removed.resolve(undefined);
  });
  onTestFinished(() => {
    observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return removed.promise;
}

const renderLate = () =>
  renderToday({
    today: "2026-12-26",
    periods: [latest],
    policies: expectedFrom("2026-12-24"),
  });

test("Not yet hides the check-in for the rest of the day, also when Today opens again, and the next day asks again", async () => {
  const { account, device, tap, expectAccessible } = await renderLate();

  const removed = checkInRemoved();
  await tap("Not yet");
  await removed;
  expect(notYet()).toBeNull();
  expect(screen.queryByText("Not yet keeps your history as it is.")).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Log period" }),
  );
  await expectAccessible();

  cleanup();
  renderComponent(
    <MemoryRouter>
      <TodayTab account={account} />
    </MemoryRouter>,
  );
  await headline("Period 2 days late");
  expect(checkIn()).toBeNull();

  device.clock = localClock("2026-12-27", "12:00", "UTC");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await headline("Period 3 days late");
  expect(checkIn()).not.toBeNull();
  expect(notYet()).not.toBeNull();
});

test("a change to a forecast input asks again on the same day", async () => {
  const { account, tap } = await renderLate();
  const removed = checkInRemoved();
  await tap("Not yet");
  await removed;

  await act(() => commitForTest(account.setCycleLength({ days: 30 })));
  expect(
    await screen.findByRole("heading", { name: "Has your period started?" }),
  ).toBeDefined();
});

test("when Not yet fails to save, the question stays with an alert that holds an app update, and Retry saves the answer", async () => {
  const { account, device, tap, expectAccessible } = await renderLate();
  device.failing = true;
  await tap("Not yet");

  const alert = await screen.findByRole("alert");
  expect(within(alert).getByText("Your answer wasn’t saved")).toBeDefined();
  expect(
    within(alert).getByText("Try again to hide the question for today."),
  ).toBeDefined();
  expect(checkIn()).not.toBeNull();
  expect(isUpdateHeld()).toBe(true);
  await expectAccessible();

  device.failing = false;
  const removed = checkInRemoved();
  await tap("Retry");
  await removed;
  expect(screen.queryByRole("alert")).toBeNull();
  expect(isUpdateHeld()).toBe(false);
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Log period" }),
  );
  const forecast = await account.readForecast();
  expect(forecast.kind === "read" && forecast.value.notYetOn).toBe(
    "2026-12-26",
  );
});

test("the next day asks again without the alert of a failed Not yet", async () => {
  const { device, tap } = await renderLate();
  device.failing = true;
  await tap("Not yet");
  await screen.findByRole("alert");

  device.clock = localClock("2026-12-27", "12:00", "UTC");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await headline("Period 3 days late");
  expect(checkIn()).not.toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});

const calendarLink = () =>
  screen.queryByRole("link", {
    name: "Forgot to log one? Add it in Calendar",
  });

test("once the period is late by a whole cycle, Today links to Calendar, also after Not yet", async () => {
  const { device, tap, expectAccessible } = await renderToday({
    today: "2027-01-20",
    periods: [latest],
    policies: expectedFrom("2026-12-24"),
  });
  await headline("Period 27 days late");
  expect(calendarLink()).toBeNull();

  moveTo(device, "2027-01-21");
  await headline("Period 28 days late");
  expect(calendarLink()?.getAttribute("href")).toBe("/calendar");
  await expectAccessible();

  const removed = checkInRemoved();
  await tap("Not yet");
  await removed;
  expect(calendarLink()).not.toBeNull();
});

test("a whole cycle late with no last day, Add last day comes before the link", async () => {
  await renderToday({
    today: "2027-01-21",
    periods: [["2026-11-26"]],
    policies: expectedFrom("2026-12-24"),
  });

  await headline("Period 28 days late");
  expect(mainText()).toContain(
    "Add last dayForgot to log one? Add it in CalendarLog today",
  );
});

test("Log period on a late day opens the Record period sheet", async () => {
  const { tap } = await renderLate();
  await tap("Log period");
  expect(screen.getByRole("dialog", { name: "Record period" })).toBeDefined();
});

test.each<{ periods: readonly PeriodDates[]; name: string }>([
  { periods: [["2026-12-16"]], name: "Your period started December 16" },
  {
    periods: [["2026-12-16", "2026-12-19"]],
    name: "Your period December 16 to 19",
  },
])("$name comes before an available estimate", async ({ periods, name }) => {
  await renderToday({ periods, policies: availablePolicies });
  await headline(name);
  expect(
    screen.queryByRole("button", { name: "How this is estimated" }),
  ).toBeNull();
});

const cyclesVary = "Cycles vary, so your period may come earlier or later.";
const recordedCycles = (count: number, shortest: number, longest: number) =>
  ({
    kind: "recorded-cycles",
    cycleLength: 29,
    count,
    mean: 29,
    shortest,
    longest,
  }) as const;
const fiveCycles =
  "Your 5 cycles from the past 6 months averaged 29 days, so Bloom counts 29 days from the start of your last period.";

test.each<{ name: string; basis: Basis; text: readonly string[] }>([
  {
    name: "the starting cycle",
    basis: { kind: "starting-cycle", cycleLength: 28 },
    text: [
      "Bloom has no recent full cycle to use, so it counts 28 days from the start of your last period.",
      "Once you record your next period, Bloom uses your own cycles.",
      cyclesVary,
    ],
  },
  {
    name: "a set cycle length",
    basis: { kind: "set-cycle-length", cycleLength: 28 },
    text: [
      "Bloom counts the 28 days you set in Settings from the start of your last period.",
      cyclesVary,
    ],
  },
  {
    name: "one recorded cycle",
    basis: recordedCycles(1, 29, 29),
    text: [
      "Your one cycle from the past 6 months was 29 days, so Bloom counts 29 days from the start of your last period.",
      cyclesVary,
    ],
  },
  {
    name: "recorded cycles 9 days apart",
    basis: recordedCycles(5, 25, 34),
    text: [fiveCycles, cyclesVary],
  },
  {
    name: "recorded cycles 10 days apart",
    basis: recordedCycles(5, 24, 34),
    text: [fiveCycles, "Your cycles vary a lot, so this may shift."],
  },
])(
  "How this is estimated explains $name, and Done returns to it",
  async ({ basis, text }) => {
    const { tap, expectAccessible } = await renderToday({
      periods: [latest],
      policies: expectedFrom("2026-12-24", basis),
    });
    await headline("Period in 5 days");

    await tap("How this is estimated");
    const explanation = screen.getByRole("dialog", {
      name: "How this is estimated",
    });
    expect(
      [...explanation.querySelectorAll("p")].map(
        ({ textContent }) => textContent,
      ),
    ).toEqual(text);
    await expectAccessible();

    await tap("Done");
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "How this is estimated" }),
    );
  },
);

const noLastDay: PeriodDates = ["2026-12-03"];

test("a period with no last day stays on its start through its 14th day, and counts down from the 15th", async () => {
  const { device, expectAccessible } = await renderToday({
    today: "2026-12-16",
    periods: [noLastDay],
    policies: expectedFrom("2027-01-01"),
  });
  await headline("Your period started December 3");

  moveTo(device, "2026-12-17");

  await headline("Period in 15 days");
  expect(mainText()).toContain("Log periodAdd last dayLog today");
  await expectAccessible();
});

test.each([
  {
    reason: "incomplete-history",
    text: "Your history after December 3 is marked incomplete.Record periodAdd last dayReview history in CalendarLog today",
  },
  {
    reason: "awaiting-period-after-contraception",
    text: "Estimates return once you record a period after stopping hormonal contraception.Record periodAdd last dayLog today",
  },
] as const)(
  "on the 15th day with no last day, $reason gives its reason, then Add last day below Record period",
  async ({ reason, text }) => {
    const { expectAccessible } = await renderToday({
      today: "2026-12-17",
      periods: [noLastDay],
      policies: unavailablePolicies(reason),
    });

    await headline("No estimate right now");
    expect(mainText()).toContain(text);
    await expectAccessible();
  },
);

test("on a late day Add last day follows the note of Not yet, and after Not yet it follows Log period", async () => {
  const { tap, expectAccessible } = await renderToday({
    today: "2027-01-03",
    periods: [noLastDay],
    policies: expectedFrom("2027-01-01"),
  });
  await headline("Period 2 days late");
  expect(mainText()).toContain(
    "Log periodNot yetNot yet keeps your history as it is.Add last dayLog today",
  );
  await expectAccessible();

  const removed = checkInRemoved();
  await tap("Not yet");
  await removed;

  expect(mainText()).toContain("Log periodAdd last dayLog today");
});

test.each([
  ["2026-12-17", "Period in 15 days"],
  ["2027-01-03", "Period 2 days late"],
])(
  "on %s Add last day opens the sheet for the latest period, and Cancel returns to it",
  async (today, title) => {
    const { tap } = await renderToday({
      today,
      periods: [["2026-11-01", "2026-11-05"], noLastDay],
      policies: expectedFrom("2027-01-01"),
    });
    await headline(title);

    await tap("Add last day");
    const dialog = screen.getByRole("dialog", {
      name: "When was the last day?",
    });
    expect(
      within(dialog).getByText("Your period started December 3."),
    ).toBeDefined();
    await tap("Cancel");

    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Add last day" }),
    );
  },
);
