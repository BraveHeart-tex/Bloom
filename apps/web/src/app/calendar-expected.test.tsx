import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import { expectedPeriodPolicies } from "@bloom/domain/test-support/prediction-policies";
import { screen, within } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import {
  openTestAccount,
  type PeriodDates,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { Calendar } from "./calendar.tsx";
import { useHistory } from "./history.ts";

function CalendarTab({ account }: { readonly account: AccountSession }) {
  return <Calendar account={account} history={useHistory(account)} />;
}

async function renderCalendar(
  [start, end]: readonly [string, string],
  ...periods: PeriodDates[]
) {
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
    policies: expectedPeriodPolicies(
      { start: day(start), end: day(end) },
      { kind: "starting-cycle", cycleLength: 28 },
    ),
  });
  onTestFinished(close);
  for (const period of periods) await recordPeriodForTest(account, period);
  const rendered = renderComponent(<CalendarTab account={account} />);
  await screen.findByRole("heading", { level: 2 });
  const tap = (name: string) =>
    rendered.user.click(screen.getByRole("button", { name }));
  const marksSheet = async () => {
    await tap("What do the marks mean?");
    const sheet = await screen.findByRole("dialog");
    const groups = within(sheet)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => [
        heading.textContent,
        within(heading.closest("section") ?? sheet)
          .getAllByRole("listitem")
          .map(({ textContent }) => textContent),
      ]);
    await tap("Done");
    return groups;
  };
  return { ...rendered, marksSheet, tap };
}

const list = () =>
  screen.getByRole("list", {
    name: screen.getByRole("heading", { level: 1 }).textContent,
  });
const named = (text: string) =>
  within(list())
    .getAllByRole("button")
    .map((button) => button.querySelector(".sr-only")?.textContent ?? "")
    .filter((name) => name.includes(text));
const strips = () =>
  within(list())
    .getAllByRole("listitem")
    .flatMap((item, index) =>
      Array.from(
        item.querySelectorAll<HTMLElement>('[data-strip="expected"]'),
        (strip) => {
          const last = index + parseFloat(strip.style.width) / 100;
          const open = strip.classList.contains("border-l-0") ? " " : "(";
          const close = strip.classList.contains("border-r-0") ? " " : ")";
          return `${open}${String(index + 1)}-${String(last)}${close}`;
        },
      ),
    );
const cardText = () =>
  screen
    .getByRole("heading", { level: 2 })
    .closest("section")
    ?.textContent.trim();

test("each expected day is marked and named, with its strip open across a week break", async () => {
  const { expectAccessible } = await renderCalendar(
    ["2026-12-24", "2026-12-28"],
    ["2026-11-26", "2026-11-30"],
  );

  expect(named("expected period")).toEqual([
    "Thursday, December 24, expected period, spotting possible",
    "Friday, December 25, expected period",
    "Saturday, December 26, expected period",
    "Sunday, December 27, expected period",
    "Monday, December 28, expected period",
  ]);
  expect(strips()).toEqual(["(24-27 ", " 28-28)"]);
  await expectAccessible();
});

test("the strip stays open across a month break, and only a month that marks one names it", async () => {
  const { marksSheet, tap } = await renderCalendar(
    ["2026-12-30", "2027-01-03"],
    ["2026-12-02", "2026-12-06"],
  );
  const recorded = ["Recorded", ["Period"]];
  const estimated = ["Estimated", ["Expected period"]];

  expect(strips()).toEqual(["(30-31 "]);
  expect(await marksSheet()).toEqual([recorded, estimated]);
  await tap("Next month");
  expect(strips()).toEqual([" 1-3)"]);
  expect(await marksSheet()).toEqual([estimated]);
  await tap("Next month");
  expect(screen.queryByText("What do the marks mean?")).toBeNull();
});

test("recorded days win over expected days, also before the last day has passed", async () => {
  const { tap } = await renderCalendar(
    ["2026-12-24", "2026-12-28"],
    ["2026-12-20", "2026-12-25"],
  );

  expect(named("expected period")).toEqual([
    "Saturday, December 26, expected period, spotting possible",
    "Sunday, December 27, expected period, spotting possible",
    "Monday, December 28, expected period",
  ]);
  expect(named("December 24")[0]).not.toContain("spotting possible");
  expect(strips()).toEqual(["(26-27 ", " 28-28)"]);
  await tap("Thursday, December 24, period, ahead");
  expect(cardText()).not.toContain("Expected period");
  expect(cardText()).not.toContain("Spotting possible");
  await tap("Saturday, December 26, expected period, spotting possible");
  expect(cardText()).toBe(
    "Saturday, Dec 26Expected periodDec 24 to 28Spotting possibleYou can log this day from December 26.",
  );
});

test("the day before the expected start and the start have the one heads-up, in the card and the name", async () => {
  const { marksSheet, tap } = await renderCalendar(
    ["2026-12-24", "2026-12-28"],
    ["2026-12-17", "2026-12-21"],
  );

  expect(named("spotting possible")).toEqual([
    "Tuesday, December 22, today, spotting possible",
    "Wednesday, December 23, spotting possible",
    "Thursday, December 24, expected period, spotting possible",
  ]);
  expect(await marksSheet()).toEqual([
    ["Recorded", ["Period"]],
    ["Estimated", ["Expected period"]],
  ]);
  await tap("Wednesday, December 23, spotting possible");
  expect(cardText()).toBe(
    "Wednesday, Dec 23Spotting possibleYour period is expected Dec 24.You can log this day from December 23.",
  );
  await tap("Thursday, December 24, expected period, spotting possible");
  expect(cardText()).toBe(
    "Thursday, Dec 24Expected periodDec 24 to 28Spotting possibleYou can log this day from December 24.",
  );
});

test("an expected start today is marked and named, with its dates and heads-up in the card of today", async () => {
  await renderCalendar(
    ["2026-12-22", "2026-12-26"],
    ["2026-11-24", "2026-11-28"],
  );

  expect(named("expected period")).toEqual([
    "Tuesday, December 22, today, expected period, spotting possible",
    "Wednesday, December 23, expected period",
    "Thursday, December 24, expected period",
    "Friday, December 25, expected period",
    "Saturday, December 26, expected period",
  ]);
  expect(cardText()).toBe(
    "Nothing logged todayExpected periodDec 22 to 26Spotting possibleLog today",
  );
});

test("an expected start before today marks no day", async () => {
  await renderCalendar(
    ["2026-12-21", "2026-12-25"],
    ["2026-11-23", "2026-11-27"],
  );

  expect(named("expected period")).toEqual([]);
  expect(named("spotting possible")).toEqual([]);
});
