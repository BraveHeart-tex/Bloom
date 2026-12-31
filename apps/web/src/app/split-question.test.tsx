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
import { Today } from "./today.tsx";

type Tab = typeof Calendar | typeof Today;
type Taps = readonly (string | RegExp)[];

function ShownTab({
  tab: Shown,
  account,
}: {
  readonly tab: Tab;
  readonly account: AccountSession;
}) {
  return <Shown account={account} history={useHistory(account)} />;
}

const october: PeriodDates = ["2026-10-02", "2026-10-06"];
const december: PeriodDates = ["2026-12-01", "2026-12-05"];
const question = "Is your history still incomplete?";
const splits =
  "This period splits the time you marked. Is anything missing on either side?";
const fills =
  "This period fills part of the time you marked. Is anything still missing?";

async function openTab(
  tab: Tab,
  {
    periods = [october, december],
    after = 0,
  }: { periods?: readonly PeriodDates[]; after?: number } = {},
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
  const stored = async () => {
    const read = await account.readPeriods();
    if (read.kind !== "read") throw new Error(read.kind);
    return read.value;
  };
  const ids = (await stored()).map(({ id }) => id);
  const [earlier = "", later] = ids.slice(after);
  await commitForTest(
    account.markHistoryGap({
      anchor: later
        ? { kind: "between", earlier, later }
        : { kind: "after-latest", latest: earlier },
    }),
  );
  const view = renderComponent(
    <MemoryRouter>
      <main>
        <ShownTab tab={tab} account={account} />
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("button", {
    name: tab === Today ? "Record period" : "Previous month",
  });
  const tap = async (...names: Taps) => {
    for (const name of names) {
      const top = screen.queryAllByRole("dialog").at(-1) ?? document.body;
      await view.user.click(await within(top).findByRole("button", { name }));
    }
  };
  const answer = async (side: string, name: string) =>
    view.user.click(
      within(screen.getByRole("group", { name: side })).getByRole("button", {
        name,
      }),
    );
  const saved = async () => {
    const dates = new Map(
      (await stored()).map(({ id, start }) => [id, start] as const),
    );
    const gaps = await new Promise((resolve) => {
      const stop = account.observePeriods((result) => {
        if (result.kind !== "read") throw new Error(result.kind);
        resolve(
          result.value.gaps
            .map(({ anchor: { kind, ...sides } }) =>
              [kind, ...Object.values(sides).map((id) => dates.get(id))].join(
                " ",
              ),
            )
            .toSorted(),
        );
      });
      onTestFinished(stop);
    });
    return { starts: [...dates.values()], gaps };
  };
  return { ...view, account, device, tap, answer, saved };
}

const sheet = () => screen.findByRole("dialog", { name: question });
const dayDetail = () =>
  screen.getByRole("dialog", { name: /^\w+day, \w{3} \d+$/, hidden: true });
const rows = async () =>
  within(await sheet())
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);
const savePeriod = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Save period" });

const recordNovember: Taps = [
  "Previous month",
  /^Saturday, November 14/,
  /^Saturday, November 14/,
  "Record period",
  /^First day/,
  "Tuesday, November 10",
  /^Last day/,
  "Saturday, November 14",
  "Save period",
];
const before = "October 7 to November 9";
const afterwards = "November 15 to 30";
const unchanged = {
  starts: ["2026-10-02", "2026-12-01"],
  gaps: ["between 2026-10-02 2026-12-01"],
};
const answers = "Still incompleteComplete";

test.each<{
  change: string;
  tab: Tab;
  account?: Parameters<typeof openTab>[1];
  taps: Taps;
  line: string;
  shows: readonly string[];
}>([
  {
    change: "a period recorded in Calendar",
    tab: Calendar,
    taps: recordNovember,
    line: splits,
    shows: [
      `?${before}${answers}`,
      "November 10 to 14 New entry",
      `?${afterwards}${answers}`,
    ],
  },
  {
    change: "a period recorded on Today without a last day",
    tab: Today,
    account: { after: 1 },
    taps: ["Record period", "Save period"],
    line: splits,
    shows: [
      `?December 6 to 21${answers}`,
      "Started December 22 New entry",
      `?After December 22${answers}`,
    ],
  },
  {
    change: "a corrected period moved into the gap",
    tab: Calendar,
    account: { periods: [october, ["2026-11-20", "2026-11-24"], december] },
    taps: [
      /^Tuesday, December 1,/,
      /^Tuesday, December 1,/,
      "Edit",
      /^First day/,
      "Previous month",
      "Tuesday, November 10",
      /^Last day/,
      "Previous month",
      "Saturday, November 14",
      "Save period",
    ],
    line: splits,
    shows: [
      `?${before}${answers}`,
      "November 10 to 14 Changed dates",
      `?November 15 to 19${answers}`,
    ],
  },
  {
    change: "a period that starts the day after the earlier one",
    tab: Today,
    account: { periods: [["2026-12-17", "2026-12-21"]] },
    taps: ["Record period", "Save period"],
    line: fills,
    shows: ["Started December 22 New entry", `?After December 22${answers}`],
  },
])(
  "$change asks about each side that has days, in time order",
  async ({ tab, account, taps, line, shows }) => {
    const view = await openTab(tab, account);
    const start = await view.saved();
    await view.tap(...taps);

    expect(await rows()).toEqual(shows);
    expect((await sheet()).textContent).toContain(line);
    expect(document.activeElement).toBe(await sheet());
    expect(savePeriod().disabled).toBe(true);
    expect(await view.saved()).toEqual(start);
    await view.expectAccessible();
  },
);

test("Save period waits for both answers, then saves the dates and answers together", async () => {
  const view = await openTab(Calendar);
  await view.tap(...recordNovember);
  await sheet();

  await view.answer(before, "Still incomplete");
  expect(savePeriod().disabled).toBe(true);
  await view.answer(afterwards, "Complete");
  expect(savePeriod().disabled).toBe(false);
  await view.answer(afterwards, "Complete");
  expect(savePeriod().disabled).toBe(true);
  await view.answer(afterwards, "Complete");
  await view.tap("Save period");

  expect(await within(dayDetail()).findByText("Nov 10 to 14")).toBeDefined();
  expect(screen.queryByRole("dialog", { name: question })).toBeNull();
  expect(await view.saved()).toEqual({
    starts: ["2026-10-02", "2026-11-10", "2026-12-01"],
    gaps: ["between 2026-10-02 2026-11-10"],
  });
});

test("on Today, saving the answers shows the new period and closes the sheet", async () => {
  const view = await openTab(Today, { after: 1 });
  await view.tap("Record period", "Save period");
  await sheet();
  await view.answer("December 6 to 21", "Complete");
  await view.answer("After December 22", "Still incomplete");
  await view.tap("Save period");

  expect(await screen.findByText("Saved")).toBeDefined();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(await view.saved()).toEqual({
    starts: ["2026-10-02", "2026-12-01", "2026-12-22"],
    gaps: ["after-latest 2026-12-22"],
  });
});

test("Cancel leaves the periods and the gap unchanged", async () => {
  const view = await openTab(Calendar);
  await view.tap(...recordNovember);
  await sheet();
  await view.answer(before, "Complete");
  await view.answer(afterwards, "Complete");
  await view.tap("Cancel");

  expect(screen.queryByRole("dialog", { name: question })).toBeNull();
  expect(await view.saved()).toEqual(unchanged);
});

test("a failed save keeps the dates and answers, and Retry saves them", async () => {
  const view = await openTab(Calendar);
  await view.tap(...recordNovember);
  await sheet();
  await view.answer(before, "Still incomplete");
  await view.answer(afterwards, "Complete");
  view.device.failing = true;
  await view.tap("Save period");

  expect((await screen.findByRole("alert")).textContent).toBe(
    "!Not savedYour dates and answers are still chosen. Try again.",
  );
  expect((await rows())[1]).toBe("November 10 to 14 New entry");
  expect(
    screen
      .getAllByRole("button", { pressed: true })
      .map(({ textContent }) => textContent),
  ).toEqual(["Still incomplete", "Complete"]);
  expect(await view.saved()).toEqual(unchanged);

  view.device.failing = false;
  await view.tap("Retry");
  expect(await within(dayDetail()).findByText("Nov 10 to 14")).toBeDefined();
  expect((await view.saved()).gaps).toEqual(["between 2026-10-02 2026-11-10"]);
});

test("a gap changed in another tab is asked about again with nothing chosen", async () => {
  const view = await openTab(Calendar);
  await view.tap(...recordNovember);
  await sheet();
  await view.answer(before, "Complete");
  await view.answer(afterwards, "Complete");
  const asked = await view.account.recordPeriodStart({ start: "2026-10-20" });
  if (asked.kind !== "resolution-required") throw new Error(asked.kind);
  await commitForTest(
    view.account.recordPeriodStart({
      start: "2026-10-20",
      gapAnswers: {
        gapId: asked.gapId,
        earlier: "complete",
        later: "still-incomplete",
      },
    }),
  );
  await view.tap("Save period");

  expect(
    await screen.findByRole("group", { name: "October 21 to November 9" }),
  ).toBeDefined();
  expect(
    within(await sheet()).queryAllByRole("button", { pressed: true }),
  ).toEqual([]);
  expect(savePeriod().disabled).toBe(true);
});
