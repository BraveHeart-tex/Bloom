import { webRoutes } from "@bloom/contracts/web-routes";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { Today } from "./today.tsx";

type Dates = readonly [start: string, end?: string];

async function record(account: AccountSession, [start, end]: Dates) {
  const recorded = await account.recordPeriodStart({ start });
  if (recorded.kind !== "committed") throw new Error(recorded.kind);
  const { id, revision } = recorded.value;
  if (end !== undefined)
    await commitForTest(
      account.setPeriodEnd({ id, expectedRevision: revision, end }),
    );
}

async function renderToday({
  today = "2026-12-19",
  periods = [],
}: { today?: string; periods?: readonly Dates[] } = {}) {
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
  for (const period of periods) await record(account, period);
  const rendered = renderComponent(
    <MemoryRouter>
      <main>
        <Today account={account} />
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { level: 1 });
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

const november: Dates = ["2026-11-20", "2026-11-24"];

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
      .innerHTML.replace(/<dialog.*<\/dialog>/s, "")
      .replace(/<[^>]*>/g, "")
      .trim(),
  ).toBe(
    "Your period started June 19Last day not recorded yet.Record a new period",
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
  periods: readonly Dates[];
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

test("a failed read shows its message, never an empty history", async () => {
  const { account, close } = await openTestAccount();
  onTestFinished(close);
  const { expectAccessible } = renderComponent(
    <Today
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
