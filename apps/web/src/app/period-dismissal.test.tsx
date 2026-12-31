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

function ShownTab({
  tab: Shown,
  account,
}: {
  readonly tab: Tab;
  readonly account: AccountSession;
}) {
  return <Shown account={account} history={useHistory(account)} />;
}

const splitQuestion = "Is your history still incomplete?";
const december: PeriodDates = ["2026-12-04", "2026-12-08"];

async function openTab(
  tab: Tab,
  { period = december, hasGap = false }: Partial<Setup>,
) {
  const device = { failing: false, held: Promise.resolve() };
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
    probes: {
      afterValidation: () => device.held,
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  await recordPeriodForTest(account, period);
  if (hasGap) {
    const read = await account.readPeriods();
    if (read.kind !== "read") throw new Error(read.kind);
    const [{ id: latest } = { id: "" }] = read.value;
    await commitForTest(
      account.markHistoryGap({ anchor: { kind: "after-latest", latest } }),
    );
  }
  const { user } = renderComponent(
    <MemoryRouter>
      <ShownTab tab={tab} account={account} />
    </MemoryRouter>,
  );
  const top = () => screen.queryAllByRole("dialog").at(-1) ?? document.body;
  const tap = async (...names: readonly (string | RegExp)[]) => {
    for (const name of names)
      await user.click(await within(top()).findByRole("button", { name }));
  };
  const hold = () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    device.held = promise.then(() => undefined);
    return () => {
      resolve(undefined);
    };
  };
  const dismissals = [
    () => tap("Cancel"),
    () => user.keyboard("{Escape}"),
    () => user.click(top().parentElement ?? top()),
  ];
  const answerSides = async () => {
    await screen.findByRole("dialog", { name: splitQuestion });
    for (const complete of screen.getAllByRole("button", { name: "Complete" }))
      await user.click(complete);
  };
  return { answerSides, device, dismissals, hold, tap };
}

interface Setup {
  readonly period: PeriodDates;
  readonly hasGap: boolean;
}

test.each<
  Partial<Setup> & {
    sheet: string;
    tab: Tab;
    opens: readonly (string | RegExp)[];
    name: string;
    save: string;
    shows: string;
  }
>([
  {
    sheet: "Record period on Today",
    tab: Today,
    opens: ["Record period", "Friday, December 18"],
    name: "Record period",
    save: "Save period",
    shows: "!Not savedDecember 18 is still chosen. Try again.",
  },
  {
    sheet: "Add last day on Today",
    tab: Today,
    period: ["2026-12-18"],
    opens: ["Add last day", "Monday, December 21"],
    name: "When was the last day?",
    save: "Save last day",
    shows: "!Not savedDecember 21 is still chosen. Try again.",
  },
  {
    sheet: "the split question on Today",
    tab: Today,
    hasGap: true,
    opens: ["Record period", "Friday, December 18", "Save period"],
    name: splitQuestion,
    save: "Save period",
    shows: "!Not savedYour dates and answers are still chosen. Try again.",
  },
  {
    sheet: "Record period in Calendar",
    tab: Calendar,
    opens: [/^Friday, December 18/, /^Friday, December 18/, "Record period"],
    name: "Record period",
    save: "Save period",
    shows: "!Not savedDecember 18 is still chosen. Try again.",
  },
  {
    sheet: "Edit period in Calendar",
    tab: Calendar,
    opens: [
      /^Saturday, December 5/,
      /^Saturday, December 5/,
      "Edit",
      "Monday, December 7",
    ],
    name: "Edit period",
    save: "Save period",
    shows: "!Not savedDecember 4 to 7 are still chosen. Try again.",
  },
  {
    sheet: "the delete question in Calendar",
    tab: Calendar,
    opens: [
      /^Saturday, December 5/,
      /^Saturday, December 5/,
      "Edit",
      "Delete period",
    ],
    name: "Delete this period?",
    save: "Delete period",
    shows: "!Not deletedDecember 4 to 8 is still recorded. Try again.",
  },
  {
    sheet: "the split question in Calendar",
    tab: Calendar,
    hasGap: true,
    opens: [
      /^Friday, December 18/,
      /^Friday, December 18/,
      "Record period",
      "Save period",
    ],
    name: splitQuestion,
    save: "Save period",
    shows: "!Not savedYour dates and answers are still chosen. Try again.",
  },
  {
    sheet: "the mark question in Calendar",
    tab: Calendar,
    opens: [
      /^Friday, December 18/,
      /^Friday, December 18/,
      "Don’t remember the dates?",
    ],
    name: "Don’t remember the dates?",
    save: "Mark as incomplete",
    shows: "!Not savedThis time isn’t marked yet. Try again.",
  },
  {
    sheet: "the mark question under an empty month",
    tab: Calendar,
    opens: ["Previous month", "Don’t remember the dates?"],
    name: "Don’t remember the dates?",
    save: "Mark as incomplete",
    shows: "!Not savedThis time isn’t marked yet. Try again.",
  },
  {
    sheet: "the remove-mark question in Calendar",
    tab: Calendar,
    hasGap: true,
    opens: [/^Friday, December 18/, /^Friday, December 18/, "Remove mark"],
    name: "Remove this mark?",
    save: "Remove mark",
    shows: "!Not removedThis time is still marked. Try again.",
  },
])(
  "$sheet stays open while its command runs, shows the failure, and then closes",
  async ({ tab, opens, name, save, shows, ...setup }) => {
    const { answerSides, device, dismissals, hold, tap } = await openTab(
      tab,
      setup,
    );
    const isOpen = () => screen.queryByRole("dialog", { name }) !== null;
    await tap(...opens);
    if (name === splitQuestion) await answerSides();
    expect(isOpen()).toBe(true);

    const release = hold();
    device.failing = true;
    await tap(save);
    for (const dismiss of dismissals) {
      await dismiss();
      expect(isOpen()).toBe(true);
    }
    expect(screen.queryByRole("alert")).toBeNull();
    release();
    expect((await screen.findByRole("alert")).textContent).toBe(shows);
    expect(isOpen()).toBe(true);

    await tap("Cancel");
    expect(isOpen()).toBe(false);
  },
);

test("Delete period does not replace an edit that is saving", async () => {
  const { device, hold, tap } = await openTab(Calendar, {});
  await tap(
    /^Saturday, December 5/,
    /^Saturday, December 5/,
    "Edit",
    "Monday, December 7",
  );
  const release = hold();
  device.failing = true;
  await tap("Save period", "Delete period");
  expect(screen.queryByRole("dialog", { name: "Edit period" })).not.toBeNull();
  release();
  await screen.findByRole("alert");

  await tap("Delete period");
  screen.getByRole("dialog", { name: "Delete this period?" });
});
