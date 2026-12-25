import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import {
  openTestAccount,
  type PeriodDates,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { Calendar } from "./calendar.tsx";

async function renderCalendar(...periods: PeriodDates[]) {
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
  });
  onTestFinished(close);
  for (const period of periods) await recordPeriodForTest(account, period);
  const rendered = renderComponent(<Calendar account={account} />);
  await screen.findByRole("heading", { level: 1 });
  const tap = (name: string) =>
    rendered.user.click(screen.getByRole("button", { name }));
  return { ...rendered, tap };
}

const month = () => screen.getByRole("heading", { level: 1 }).textContent;
const days = () =>
  within(screen.getByRole("list", { name: month() }))
    .getAllByRole("listitem")
    .map(({ children }) =>
      Array.from(children, (part) =>
        part.getAttribute("aria-hidden") === "true" ? "" : part.textContent,
      ).join(""),
    );
const periodDays = () => days().filter((day) => day.includes("period"));

test("a recorded period covers each of its days, and today is named", async () => {
  const { expectAccessible } = await renderCalendar([
    "2026-12-04",
    "2026-12-08",
  ]);

  expect(days()).toHaveLength(31);
  expect(periodDays()).toEqual([
    "Friday, December 4, period",
    "Saturday, December 5, period",
    "Sunday, December 6, period",
    "Monday, December 7, period",
    "Tuesday, December 8, period",
  ]);
  expect(days().filter((day) => day.includes("today"))).toEqual([
    "Tuesday, December 22, today",
  ]);
  expect(days()[8]).toBe("Wednesday, December 9");
  const key = screen.getByRole("region", { name: "Key" });
  expect(
    within(key)
      .getAllByRole("listitem")
      .map(({ textContent }) => textContent),
  ).toEqual(["Period", "Today"]);
  await expectAccessible();
});

test("a period that runs into the next month covers its days in both", async () => {
  const { tap } = await renderCalendar(["2026-11-29", "2026-12-02"]);

  expect(periodDays()).toEqual([
    "Tuesday, December 1, period",
    "Wednesday, December 2, period",
  ]);
  await tap("Previous month");
  expect(periodDays()).toEqual([
    "Sunday, November 29, period",
    "Monday, November 30, period",
  ]);
});

test("a period whose last day is unknown marks only its first day", async () => {
  await renderCalendar(["2026-12-19"]);

  expect(periodDays()).toEqual(["Saturday, December 19, period"]);
});

test("today in a period is named as both", async () => {
  await renderCalendar(["2026-12-22"]);

  expect(periodDays()).toEqual(["Tuesday, December 22, today, period"]);
});

test("Calendar opens on today's month, and its buttons change the month and announce it", async () => {
  const { tap } = await renderCalendar();
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading.getAttribute("aria-live")).toBe("polite");
  expect(month()).toBe("December 2026");
  expect(
    screen
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label")),
  ).toEqual(["Previous month", "Next month"]);

  await tap("Next month");
  expect(month()).toBe("January 2027");
  expect(days()).toHaveLength(31);
  await tap("Previous month");
  await tap("Previous month");

  expect(month()).toBe("November 2026");
  expect(days()).toHaveLength(30);
  expect(screen.getByRole("heading", { level: 1 })).toBe(heading);
});

test("a failed read shows its message, never an empty month", async () => {
  const { account, close } = await openTestAccount();
  onTestFinished(close);
  const { expectAccessible } = renderComponent(
    <Calendar
      account={{
        ...account,
        observePeriods: (listener) => {
          listener({ kind: "storage-failed", code: "unavailable" });
          return () => undefined;
        },
      }}
    />,
  );

  expect(month()).toBe("Bloom could not open its storage");
  expect(screen.queryByRole("list")).toBeNull();
  expect(
    screen.getAllByRole("button").map(({ textContent }) => textContent),
  ).toEqual(["Reload"]);
  await expectAccessible();
});
