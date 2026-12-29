import { webRoutes } from "@bloom/contracts/web-routes";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  type PeriodDates,
  openTestAccount,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { useHistory } from "./history.ts";
import { Today } from "./today.tsx";

function TodayTab({ account }: { readonly account: AccountSession }) {
  return <Today account={account} history={useHistory(account)} />;
}

async function renderToday({
  today = "2026-12-19",
  periods = [],
}: { today?: string; periods?: readonly PeriodDates[] } = {}) {
  const device = { clock: localClock(today, "12:00", "UTC"), failing: false };
  const { account, close } = await openTestAccount({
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
  for (const period of periods) await recordPeriodForTest(account, period);
  const rendered = renderComponent(
    <MemoryRouter>
      <main>
        <TodayTab account={account} />
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: /^Record (a new )?period$/ });
  const starts = async () => {
    const read = await account.readPeriods();
    return read.kind === "read"
      ? read.value.map(({ start, end }) => [start, end])
      : read.kind;
  };
  const tap = (name: string) =>
    rendered.user.click(screen.getByRole("button", { name }));
  return { ...rendered, account, device, starts, tap };
}

const headline = (name: string) =>
  screen.findByRole("heading", { level: 1, name });
const sheet = () => screen.queryByRole("dialog");
const chosenDay = () =>
  screen.getByRole("button", { pressed: true }).getAttribute("aria-label");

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
  expect(
    screen
      .getByRole("main")
      .innerHTML.replace(/<[^>]*>/g, "")
      .trim(),
  ).toBe(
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
  expect(
    screen.getByRole("dialog", { name: "When was the first day?" }),
  ).toBeDefined();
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
  taps: readonly string[];
  title: string;
  detail: string;
}>([
  {
    refused: "future",
    periods: [november],
    open: "Record period",
    taps: ["Monday, December 21"],
    title: "December 21 is in the future",
    detail: "Nothing was saved. Choose today or an earlier day.",
  },
  {
    refused: "recorded",
    periods: [november],
    open: "Record period",
    taps: ["Previous month", "Sunday, November 22, period"],
    title: "November 22 is in your period from November 20 to 24",
    detail: "Nothing was saved. Choose another day.",
  },
  {
    refused: "recorded across two months",
    periods: [["2026-11-28", "2026-12-02"]],
    open: "Record period",
    taps: ["Tuesday, December 1, period"],
    title: "December 1 is in your period from November 28 to December 2",
    detail: "Nothing was saved. Choose another day.",
  },
  {
    refused: "shared with a period whose last day is unknown",
    periods: [["2026-12-19"]],
    open: "Record a new period",
    taps: [],
    title: "This overlaps your period that started December 19",
    detail: "Nothing was saved. Choose another day.",
  },
])(
  "a $refused start is refused with the reason until another day is chosen",
  async ({ periods, open, taps, title, detail }) => {
    const { tap, starts, expectAccessible } = await renderToday({ periods });
    const before = await starts();
    await tap(open);
    for (const name of taps) await tap(name);
    await tap("Save period");

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(title)).toBeDefined();
    expect(within(alert).getByText(detail)).toBeDefined();
    expect(screen.getByRole("button", { name: "Save period" })).toBeDefined();
    expect(sheet()).not.toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(await starts()).toEqual(before);
    await expectAccessible();

    await tap(
      screen
        .getAllByRole("button", { pressed: false })[0]
        ?.getAttribute("aria-label") ?? "",
    );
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

  await tap("Save last day");

  await headline("Your last period December 19 to 23");
  expect(screen.getByText("5 days")).toBeDefined();
  expect(sheet()).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Saved");
  expect(document.activeElement?.textContent).toBe("Record period");
  expect(screen.queryByRole("button", { name: "Add last day" })).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
  expect(await starts()).toEqual([["2026-12-19", "2026-12-23"]]);
  await expectAccessible();
});

test("a period that ended on its first day is one date and 1 day", async () => {
  await renderToday({ periods: [["2026-12-19", "2026-12-19"]] });

  await headline("Your last period December 19");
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
  day: string;
  title: string;
  detail: string;
}>([
  {
    refused: "before the start",
    start: "2026-12-19",
    elsewhere: [],
    day: "Thursday, December 17",
    title: "December 17 is before your period started",
    detail: "Nothing was saved. Choose December 19 or later.",
  },
  {
    refused: "in the future",
    start: "2026-12-19",
    elsewhere: [],
    day: "Friday, December 25",
    title: "December 25 is in the future",
    detail: "Nothing was saved. Choose today or an earlier day.",
  },
  {
    refused: "past later periods",
    start: "2026-12-04",
    elsewhere: ["2026-12-20", "2026-12-19"],
    day: "Monday, December 21",
    title: "This overlaps your period that started December 19",
    detail: "Nothing was saved. Choose a day before December 19.",
  },
])(
  "a last day $refused is refused with the reason and changes nothing",
  async ({ start, elsewhere, day, title, detail }) => {
    const { account, tap, starts, expectAccessible } = await renderToday({
      today: "2026-12-23",
      periods: [[start]],
    });
    await tap("Add last day");
    for (const later of elsewhere) await recordPeriodForTest(account, [later]);
    const before = await starts();
    await tap(day);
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
