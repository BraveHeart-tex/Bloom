import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";
import {
  openTestAccount,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { RecordPeriodForm } from "./record-period-form.tsx";

const today = day("2026-12-31");
const filledIn = "Last day filled in from your usual period length.";
const leaveEmpty = "Leave the last day empty if you don’t know it.";

async function renderForm({
  usualLength,
  isCorrecting = false,
  opensOn = "start",
}: {
  usualLength?: number;
  isCorrecting?: boolean;
  opensOn?: "start" | "end";
} = {}) {
  const { account, close } = await openTestAccount({
    clock: localClock(today, "12:00", "UTC"),
  });
  onTestFinished(close);
  if (isCorrecting) await recordPeriodForTest(account, [today]);
  const readRecorded = async () => {
    const read = await account.readPeriods();
    if (read.kind !== "read") throw new Error(read.kind);
    return read.value;
  };
  const [period] = await readRecorded();
  const saved = Promise.withResolvers<undefined>();
  const rendered = renderComponent(
    <RecordPeriodForm
      account={account}
      isSavingRef={{ current: false }}
      entry={{ dates: { start: today }, ...(period && { period }) }}
      usualDays={usualLength}
      opensOn={opensOn}
      onSaved={() => {
        saved.resolve(undefined);
      }}
      onSplit={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  const choose = async (...names: (string | RegExp)[]) => {
    for (const name of names)
      await rendered.user.click(screen.getByRole("button", { name }));
  };
  return { ...rendered, choose, saved: saved.promise, readRecorded };
}

const dates = () =>
  within(screen.getByRole("group", { name: "Period dates" }))
    .getAllByRole("button")
    .map(({ textContent }) => textContent);

test("a usual length of 5 days fills in the day 4 days ahead, and only Save period stores it", async () => {
  const { choose, expectAccessible, readRecorded, saved } = await renderForm({
    usualLength: 5,
  });

  expect(dates()).toEqual(["First dayDecember 31", "Last dayJanuary 4"]);
  expect(screen.queryByText(leaveEmpty)).toBeNull();
  await expectAccessible();
  expect(await readRecorded()).toEqual([]);

  await choose("Save period");
  await saved;
  expect(await readRecorded()).toMatchObject([
    { start: "2026-12-31", end: "2027-01-04" },
  ]);
});

test("a sheet that opens on the last day shows the month of the filled-in day", async () => {
  await renderForm({ usualLength: 5, opensOn: "end" });

  expect(
    screen.getByRole("button", { name: "Monday, January 4", pressed: true }),
  ).toBeDefined();
});

test("changing the start fills in the last day again only when it is today or later", async () => {
  const { choose } = await renderForm({ usualLength: 5 });

  await choose("Sunday, December 27");
  expect(dates()).toEqual(["First dayDecember 27", "Last dayDecember 31"]);
  expect(screen.getByText(filledIn)).toBeDefined();

  await choose("Saturday, December 26");
  expect(dates()).toEqual(["First dayDecember 26", "Last dayNot recorded"]);
  expect(screen.getByText(leaveEmpty)).toBeDefined();

  await choose("Tuesday, December 29");
  expect(dates()).toEqual(["First dayDecember 29", "Last dayJanuary 2"]);
});

test.each([
  ["changed", ["Saturday, January 2"], "Last dayJanuary 2"],
  ["removed", ["Remove last day"], "Last dayNot recorded"],
])(
  "a last day the user %s stays that way when the start changes",
  async (_, taps, lastDay) => {
    const { choose } = await renderForm({ usualLength: 5 });

    await choose(/^Last day/, ...taps);
    expect(screen.queryByText(filledIn)).toBeNull();
    await choose(/^First day/, "Wednesday, December 30");

    expect(dates()).toEqual(["First dayDecember 30", lastDay]);
  },
);

test.each(["First day", "Last day"])(
  "Remove last day empties the filled-in day while %s is chosen, and focuses the last day",
  async (tile) => {
    const { choose } = await renderForm({ usualLength: 5 });

    await choose(new RegExp(`^${tile}`), "Remove last day");

    expect(dates()).toEqual(["First dayDecember 31", "Last dayNot recorded"]);
    expect(
      screen.queryByRole("button", { name: "Remove last day" }),
    ).toBeNull();
    expect(document.activeElement?.textContent).toBe("Last dayNot recorded");
  },
);

test.each([
  ["with no usual length set", {}],
  ["when correcting a period", { usualLength: 5, isCorrecting: true }],
])("nothing is filled in %s", async (_, setup) => {
  const { choose } = await renderForm(setup);

  expect(dates()).toEqual(["First dayDecember 31", "Last dayNot recorded"]);
  await choose("Wednesday, December 30");
  expect(dates()).toEqual(["First dayDecember 30", "Last dayNot recorded"]);
  expect(screen.getByText(leaveEmpty)).toBeDefined();
});
