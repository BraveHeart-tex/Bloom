import {
  day as calendarDay,
  localClock,
} from "@bloom/domain/test-support/calendar-dates";
import { act, screen, within } from "@testing-library/react";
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

function CalendarTab({ account }: { readonly account: AccountSession }) {
  return <Calendar account={account} history={useHistory(account)} />;
}

async function renderCalendar(...periods: PeriodDates[]) {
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
  const rendered = renderComponent(<CalendarTab account={account} />);
  await screen.findByRole("list", { name: "December 2026" });
  await screen.findByRole("heading", { level: 2 });
  const tap = (name: string) =>
    rendered.user.click(screen.getByRole("button", { name }));
  const openDay = async (name: string) => {
    const button = screen.getByRole("button", { name });
    if (button.getAttribute("aria-pressed") === "false") await tap(name);
    await tap(name);
  };
  const recorded = async () => {
    const read = await account.readPeriods();
    return read.kind === "read"
      ? read.value.map(({ start, end }) => [start, end])
      : read.kind;
  };
  return { ...rendered, account, device, openDay, recorded, tap };
}

const month = () => screen.getByRole("heading", { level: 1 }).textContent;
const days = () =>
  within(screen.getByRole("list", { name: month() }))
    .getAllByRole("button")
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

function strips() {
  const list = screen.getByRole("list", { name: month() });
  return within(list)
    .getAllByRole("listitem")
    .flatMap((item, index) =>
      Array.from(
        item.querySelectorAll<HTMLElement>("[data-strip]"),
        (strip) => {
          const first = index + 1;
          const last = index + parseFloat(strip.style.width) / 100;
          const open = strip.classList.contains("border-l-0") ? " " : "(";
          const close = strip.classList.contains("border-r-0") ? " " : ")";
          const ahead = strip.dataset.strip === "ahead" ? "+" : "";
          return `${open}${String(first)}-${String(last)}${ahead}${close}`;
        },
      ),
    );
}

test("a period is one strip, open at each week and month break on both sides", async () => {
  const { tap, expectAccessible } = await renderCalendar([
    "2026-12-19",
    "2027-01-04",
  ]);

  expect(strips()).toEqual(["(19-20 ", " 21-22 ", " 23-27+ ", " 28-31+ "]);
  expect(periodDays().slice(2, 5)).toEqual([
    "Monday, December 21, period",
    "Tuesday, December 22, today, period",
    "Wednesday, December 23, period, ahead",
  ]);
  await tap("Next month");
  expect(strips()).toEqual([" 1-3+ ", " 4-4+)"]);
  await expectAccessible();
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
      .slice(0, 2)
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
    <CalendarTab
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

const cardText = () =>
  screen
    .queryByRole("heading", { level: 2 })
    ?.closest("section")
    ?.textContent.trim();
const rows = () => {
  const values = screen.queryAllByRole("definition");
  return screen
    .queryAllByRole("term")
    .map(({ textContent }, index) => [textContent, values[index]?.textContent]);
};
const selectedDays = () =>
  screen
    .queryAllByRole("button", { pressed: true })
    .map((button) => button.querySelector(".sr-only")?.textContent);
const hasTodayLine = (name: string) =>
  screen.getByRole("button", { name }).querySelector(".w-4") !== null;

test("the first tap selects a day and leaves a line under today, and a second tap or its log button opens it", async () => {
  const { tap, expectAccessible } = await renderCalendar();
  const today = "Tuesday, December 22, today";
  expect(selectedDays()).toEqual([today]);
  expect(hasTodayLine(today)).toBe(false);
  expect(cardText()).toBe("Nothing logged todayLog today");

  await tap("Monday, December 14");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(selectedDays()).toEqual(["Monday, December 14"]);
  expect(hasTodayLine(today)).toBe(true);
  expect(cardText()).toBe("Nothing loggedLog December 14");
  await expectAccessible();

  await tap("Monday, December 14");
  expect(screen.getByRole("dialog", { name: "Monday, Dec 14" })).toBeDefined();
  await tap("Done");
  await tap("Log December 14");
  expect(screen.getByRole("dialog", { name: "Monday, Dec 14" })).toBeDefined();
  await tap("Done");
  expect(document.activeElement?.textContent).toBe("Log December 14");
});

test("a day with an entry shows its date and Edit, and closing a day whose log button is gone returns focus to the day", async () => {
  const { account, tap, expectAccessible } = await renderCalendar([
    "2026-12-04",
    "2026-12-08",
  ]);
  await commitForTest(
    account.setObservationField({
      date: "2026-12-11",
      field: "spotting",
      value: "no-spotting-noticed",
    }),
  );
  await tap("Saturday, December 5, period");
  expect(cardText()).toBe("Saturday, Dec 5EditPeriodDec 4 to 8");
  await screen.findByRole("button", { name: "Friday, December 11, logged" });
  await tap("Friday, December 11, logged");
  await screen.findByRole("heading", { name: "Friday, Dec 11" });
  expect(rows()).toEqual([["Spotting", "Not noticed"]]);
  await expectAccessible();
  await tap("Edit");
  expect(screen.getByRole("dialog", { name: "Friday, Dec 11" })).toBeDefined();
  await tap("Done");
  expect(document.activeElement?.textContent).toBe("Edit");

  await tap("Monday, December 14");
  await tap("Log December 14");
  await screen.findByRole("button", { name: "Light" });
  await tap("Light");
  await screen.findByRole("button", {
    name: "Monday, December 14, logged",
    hidden: true,
  });
  await tap("Done");
  expect(rows()).toEqual([["Flow", "Light"]]);
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Monday, December 14, logged" }),
  );

  await tap("Edit");
  await screen.findByRole("button", { name: "Light" });
  await tap("Light");
  await screen.findByRole("button", {
    name: "Monday, December 14",
    hidden: true,
  });
  await tap("Done");
  expect(cardText()).toBe("Nothing loggedLog December 14");
});

async function logFullDay(account: AccountSession, date: string) {
  for (const [field, value] of [
    ["flow", "no-flow"],
    ["spotting", "spotting-noticed"],
    ["mood", ["sad", "calm"]],
    ["energy", "low"],
    ["discharge", ["creamy"]],
  ] as const)
    await commitForTest(
      account.setObservationField({
        date,
        expectedRevision: await revisionOn(account, date),
        field,
        value,
      } as Parameters<AccountSession["setObservationField"]>[0]),
    );
  await commitForTest(
    account.setObservationField({
      date,
      expectedRevision: await revisionOn(account, date),
      field: "symptoms",
      value: { headache: "unspecified", "cramps-pain": "moderate" },
    }),
  );
}

async function revisionOn(account: AccountSession, date: string) {
  const read = await account.readObservation(calendarDay(date));
  return read.kind === "read" ? read.value?.revision : undefined;
}

test("the card lists each kind of entry in order, without severity, and intimacy only while its section is on", async () => {
  const { account, tap, expectAccessible } = await renderCalendar();
  const turn = (enabled: boolean) =>
    commitForTest(account.setSexualActivityVisibility({ enabled }));
  await turn(true);
  await logFullDay(account, "2026-12-18");
  for (let count = 0; count < 2; count += 1)
    await commitForTest(account.addEncounter({ date: "2026-12-18" }));
  const logged = "Friday, December 18, spotting, logged";
  await screen.findByRole("button", { name: `${logged}, intimacy` });
  await tap(`${logged}, intimacy`);
  await screen.findByRole("heading", { name: "Friday, Dec 18" });

  const observed = [
    ["Flow", "None"],
    ["Spotting", "Noticed"],
    ["Symptoms", "Cramps or pain, Headache"],
    ["Mood", "Calm, Sad"],
    ["Energy", "Low"],
    ["Discharge", "Creamy"],
  ];
  expect(rows()).toEqual([...observed, ["Intimacy", "Recorded"]]);
  await expectAccessible();

  await turn(false);
  await screen.findByRole("button", { name: logged });
  expect(rows()).toEqual(observed);
});

test.each<{
  readonly name: string;
  readonly period: PeriodDates;
  readonly day: string;
  readonly dates: string;
}>([
  {
    name: "a past day",
    period: ["2026-12-08", "2026-12-12"],
    day: "Thursday, December 10, period",
    dates: "Dec 8 to 12",
  },
  {
    name: "a day ahead",
    period: ["2026-12-20", "2027-01-02"],
    day: "Thursday, December 24, period, ahead",
    dates: "Dec 20 to Jan 2",
  },
  {
    name: "a first day with an unknown last day",
    period: ["2026-12-10"],
    day: "Thursday, December 10, period",
    dates: "Dec 10",
  },
])(
  "$name in a recorded period shows its dates",
  async ({ period, day, dates }) => {
    const { tap } = await renderCalendar(period);
    await tap(day);
    expect(rows()).toEqual([["Period", dates]]);
  },
);

test("a day in an incomplete gap shows History before what was logged", async () => {
  const { account, tap } = await renderCalendar(["2026-12-10", "2026-12-14"]);
  const periods = await account.readPeriods();
  if (periods.kind !== "read" || !periods.value[0])
    throw new Error("no period");
  await commitForTest(
    account.markHistoryGap({
      anchor: { kind: "before-earliest", earliest: periods.value[0].id },
    }),
  );
  await screen.findByRole("button", {
    name: "Thursday, December 3, incomplete history",
  });
  await tap("Thursday, December 3, incomplete history");
  expect(rows()).toEqual([["History", "Incomplete"]]);

  await logFullDay(account, "2026-12-03");
  await screen.findByText("Headache", { exact: false });
  expect(rows().slice(0, 2)).toEqual([
    ["History", "Incomplete"],
    ["Flow", "None"],
  ]);
});

test("a failed read of the selected day shows its message, never an empty day", async () => {
  const { account, close } = await openTestAccount();
  onTestFinished(close);
  renderComponent(
    <CalendarTab
      account={{
        ...account,
        observeObservation: (_date, listener) => {
          listener({ kind: "storage-failed", code: "unavailable" });
          return () => undefined;
        },
      }}
    />,
  );

  await screen.findByRole("heading", {
    name: "Bloom could not open its storage",
  });
  expect(cardText()).toBeUndefined();
});

test("a future day says from when it can be logged and has no log button, and a day ahead in a period keeps Edit", async () => {
  const { tap } = await renderCalendar(["2026-12-20", "2026-12-25"]);
  await tap("Monday, December 28");
  expect(cardText()).toBe(
    "Monday, Dec 28You can log this day from December 28.",
  );
  await tap("Thursday, December 24, period, ahead");
  expect(cardText()).toBe(
    "Thursday, Dec 24EditPeriodDec 20 to 25You can log this day from December 24.",
  );
});

test("the 2 days after a last day are named spotting possible with the reason, today and later only", async () => {
  const { tap, user, expectAccessible } = await renderCalendar(
    ["2026-11-26", "2026-11-30"],
    ["2026-12-17", "2026-12-21"],
  );
  const today = "Tuesday, December 22, today, spotting possible";
  const tomorrow = "Wednesday, December 23, spotting possible";
  const possible = () =>
    days().filter((name) => name.includes("spotting possible"));
  expect(possible()).toEqual([today, tomorrow]);
  expect(cardText()).toBe(
    "Nothing logged todayLog todaySpotting possibleYour period ended Dec 21.",
  );
  await expectAccessible();
  const { names, markers } = await readMarks(user);
  expect(names).toEqual(["Period"]);
  expect(markers(today)).toEqual([]);

  await tap(tomorrow);
  expect(cardText()).toBe(
    "Wednesday, Dec 23Spotting possibleYour period ended Dec 21.You can log this day from December 23.",
  );

  await tap("Previous month");
  expect((await readMarks(user)).names).toEqual(["Period"]);
});

test("no day before today is marked spotting possible", async () => {
  const { user } = await renderCalendar(["2026-12-16", "2026-12-20"]);
  expect(days().filter((name) => name.includes("spotting"))).toEqual([
    "Tuesday, December 22, today, spotting possible",
  ]);
  expect((await readMarks(user)).names).toEqual(["Period"]);
});

test.each([
  {
    value: "spotting-noticed",
    name: "Tuesday, December 22, today, spotting",
    answer: "Noticed",
  },
  {
    value: "no-spotting-noticed",
    name: "Tuesday, December 22, today, logged",
    answer: "Not noticed",
  },
] as const)(
  "logged spotting, $answer, replaces spotting possible on its day",
  async ({ value, name, answer }) => {
    const { account } = await renderCalendar(["2026-12-17", "2026-12-21"]);
    await commitForTest(
      account.setObservationField({
        date: "2026-12-22",
        field: "spotting",
        value,
      }),
    );
    await screen.findByRole("button", { name });
    await screen.findByRole("heading", { name: "Tuesday, Dec 22" });
    expect(days().filter((day) => day.includes("possible"))).toEqual([
      "Wednesday, December 23, spotting possible",
    ]);
    await screen.findByRole("heading", { name: "Tuesday, Dec 22" });
    expect(cardText()).toBe(`Tuesday, Dec 22EditSpotting${answer}`);
  },
);

test("another month has no selected day and no card until a tap, and today's month returns to today", async () => {
  const { tap } = await renderCalendar();
  await tap("Monday, December 14");
  await tap("Previous month");
  expect(selectedDays()).toEqual([]);
  expect(cardText()).toBeUndefined();

  await tap("Saturday, November 14");
  expect(selectedDays()).toEqual(["Saturday, November 14"]);
  await screen.findByRole("button", { name: "Log November 14" });

  await tap("Next month");
  expect(selectedDays()).toEqual(["Tuesday, December 22, today"]);
});

const drawings = (element: HTMLElement) =>
  Array.from(element.querySelectorAll("svg"), ({ outerHTML }) => outerHTML);

const marksLink = { name: "What do the marks mean?" };

async function readMarks(user: ReturnType<typeof renderComponent>["user"]) {
  await user.click(screen.getByRole("button", marksLink));
  const sheet = within(await screen.findByRole("dialog"));
  const marks = sheet
    .getAllByRole("listitem")
    .map((item) => ({ name: item.textContent, drawn: drawings(item)[0] }));
  await user.click(sheet.getByRole("button", { name: "Done" }));
  await screen.findByRole("button", marksLink);
  const names = marks.map(({ name }) => name);
  const markers = (day: string) =>
    drawings(screen.getByRole("button", { name: day })).map(
      (drawing) => marks.find(({ drawn }) => drawn === drawing)?.name,
    );
  return { names, markers };
}

test("the marks sheet names each mark in the shown month and no other, and Done returns focus to its link", async () => {
  const { account, tap, user, expectAccessible } = await renderCalendar(
    ["2026-10-20", "2026-10-24"],
    ["2026-12-19", "2026-12-26"],
  );
  expect((await readMarks(user)).names).toEqual(["Period", "Days ahead"]);

  const read = await account.readPeriods();
  const [earlier = "", later = ""] =
    read.kind === "read" ? read.value.map(({ id }) => id) : [];
  await commitForTest(
    account.markHistoryGap({ anchor: { kind: "between", earlier, later } }),
  );
  await commitForTest(
    account.setObservationField({
      date: "2026-12-10",
      field: "spotting",
      value: "spotting-noticed",
    }),
  );
  await screen.findByRole("button", {
    name: "Thursday, December 10, incomplete history, spotting",
  });
  await tap(marksLink.name);
  const sheet = within(
    await screen.findByRole("dialog", { name: "Marks in December" }),
  );
  expect(
    sheet.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
  ).toEqual(["Recorded"]);
  expect(
    sheet.getAllByRole("listitem").map(({ textContent }) => textContent),
  ).toEqual(["Period", "Days ahead", "Spotting", "Incomplete"]);
  expect(screen.getByRole("dialog").textContent).not.toContain("?");
  await expectAccessible();
  await user.click(sheet.getByRole("button", { name: "Done" }));
  const link = await screen.findByRole("button", marksLink);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(link);

  await tap("Previous month");
  expect((await readMarks(user)).names).toEqual(["Incomplete"]);
  expect(
    screen.getByRole("list", { name: "November 2026" }).textContent,
  ).not.toContain("?");
});

test("a month whose only cue is today, or with nothing at all, has no marks link", async () => {
  const { tap } = await renderCalendar(["2026-10-20", "2026-10-24"]);
  expect(screen.queryByRole("button", marksLink)).toBeNull();
  await tap("Previous month");
  expect(screen.getByText("No period recorded in November.")).toBeDefined();
  expect(screen.queryByRole("button", marksLink)).toBeNull();
  await tap("Previous month");
  expect(screen.getByRole("button", marksLink)).toBeDefined();
});

test("a day with Spotting noticed shows the drop, and any other logged field the dot, each named", async () => {
  const { account, expectAccessible, tap, user } = await renderCalendar([
    "2026-12-04",
    "2026-12-08",
  ]);
  for (const change of [
    { date: "2026-11-30", field: "flow", value: "light" },
    { date: "2026-12-05", field: "flow", value: "medium" },
    { date: "2026-12-10", field: "spotting", value: "spotting-noticed" },
    { date: "2026-12-11", field: "spotting", value: "no-spotting-noticed" },
    { date: "2026-12-15", field: "spotting", value: "spotting-noticed" },
    { date: "2026-12-22", field: "energy", value: "low" },
  ] as const)
    await commitForTest(account.setObservationField(change));
  const status = await account.readObservation(calendarDay("2026-12-15"));
  await commitForTest(
    account.setObservationField({
      date: "2026-12-15",
      expectedRevision:
        status.kind === "read" ? status.value?.revision : undefined,
      field: "mood",
      value: ["calm"],
    }),
  );

  const both = "Tuesday, December 15, spotting, logged";
  await screen.findByRole("button", { name: both });
  const { markers } = await readMarks(user);
  expect(markers(both)).toEqual(["Spotting"]);
  expect(markers("Saturday, December 5, period, logged")).toEqual(["Logged"]);
  expect(markers("Thursday, December 10, spotting")).toEqual(["Spotting"]);
  expect(markers("Friday, December 11, logged")).toEqual(["Logged"]);
  expect(markers("Tuesday, December 22, today, logged")).toEqual(["Logged"]);
  expect(markers("Wednesday, December 9")).toEqual([]);
  await expectAccessible();

  await tap("Previous month");
  expect(
    await screen.findByRole("button", { name: "Monday, November 30, logged" }),
  ).toBeDefined();
});

test("while sexual activity is on, a day with encounters shows one heart, and turning it off removes every heart from the open Calendar", async () => {
  const { account, expectAccessible, tap, user } = await renderCalendar();
  const turn = (enabled: boolean) =>
    commitForTest(account.setSexualActivityVisibility({ enabled }));
  const withHeart = () => days().filter((day) => day.includes("intimacy"));
  await turn(true);
  for (const date of ["2026-11-30", "2026-12-10", "2026-12-12", "2026-12-12"])
    await commitForTest(
      account.addEncounter({
        date,
        activityLabel: "partnered",
        reportedProtectionMethods: ["condom"],
      }),
    );
  for (const [field, value] of [
    ["spotting", "spotting-noticed"],
    ["flow", "light"],
  ] as const) {
    const read = await account.readObservation(calendarDay("2026-12-10"));
    await commitForTest(
      account.setObservationField({
        date: "2026-12-10",
        expectedRevision:
          read.kind === "read" ? read.value?.revision : undefined,
        field,
        value,
      } as Parameters<AccountSession["setObservationField"]>[0]),
    );
  }

  const all = "Thursday, December 10, spotting, logged, intimacy";
  await screen.findByRole("button", { name: all });
  expect(withHeart()).toEqual([all, "Saturday, December 12, intimacy"]);
  const { names, markers } = await readMarks(user);
  expect(names).toEqual(["Spotting", "Intimacy"]);
  expect(markers(all)).toEqual(names);
  expect(markers("Saturday, December 12, intimacy")).toEqual(["Intimacy"]);
  await expectAccessible();

  await turn(false);
  await screen.findByRole("button", {
    name: "Thursday, December 10, spotting, logged",
  });
  expect(withHeart()).toEqual([]);
  expect((await readMarks(user)).names).toEqual(["Spotting"]);

  await turn(true);
  await tap("Previous month");
  expect(
    await screen.findByRole("button", {
      name: "Monday, November 30, intimacy",
    }),
  ).toBeDefined();
});

test.each([
  "observeLoggedDays",
  "observeEncounterDays",
  "observeSexualActivityVisibility",
] as const)(
  "a failed %s shows its message, never a month without markers",
  async (observe) => {
    const { account, close } = await openTestAccount();
    onTestFinished(close);
    const failing: Pick<AccountSession, typeof observe> = {
      ...account,
      [observe]: (
        listener: (result: {
          readonly kind: "storage-failed";
          readonly code: "unavailable";
        }) => void,
      ) => {
        listener({ kind: "storage-failed", code: "unavailable" });
        return () => undefined;
      },
    };
    renderComponent(<CalendarTab account={{ ...account, ...failing }} />);

    expect(
      await screen.findByRole("heading", {
        name: "Bloom could not open its storage",
      }),
    ).toBeDefined();
    expect(screen.queryByRole("list")).toBeNull();
  },
);

const day = (name: string) => screen.getByRole("dialog", { name });
const dayDetail = () =>
  screen.getByRole("dialog", { name: /^\w+day, \w{3} \d+$/, hidden: true });
const sheet = () => screen.queryByRole("dialog", { name: "Record period" });

async function openRecordPeriod(
  { user, openDay, tap }: Awaited<ReturnType<typeof renderCalendar>>,
  name = "Friday, November 6",
  title = "Friday, Nov 6",
) {
  if (name.includes("November")) await tap("Previous month");
  await openDay(name);
  await user.click(
    within(day(title)).getByRole("button", { name: "Record period" }),
  );
  return (button: string | RegExp) =>
    user.click(
      within(screen.getByRole("dialog", { name: "Record period" })).getByRole(
        "button",
        { name: button },
      ),
    );
}

const dates = () =>
  within(screen.getByRole("group", { name: "Period dates" }))
    .getAllByRole("button")
    .map(({ textContent }) => textContent);
const problem = async () =>
  Array.from(
    (await screen.findByRole("alert")).querySelectorAll("p"),
    ({ textContent }) => textContent,
  );

test.each([
  { from: 1, to: 16, first: "Tuesday, Dec 1", last: "Wednesday, Dec 16" },
  { from: 17, to: 31, first: "Thursday, Dec 17", last: "Thursday, Dec 31" },
])(
  "every day from December $from to $to opens its day detail, titled with its date",
  async ({ from, to, first, last }) => {
    const { user, expectAccessible } = await renderCalendar();
    const buttons = within(
      screen.getByRole("list", { name: "December 2026" }),
    ).getAllByRole("button");
    const titles: (string | null)[] = [];
    for (const button of buttons.slice(from - 1, to)) {
      if (button.getAttribute("aria-pressed") === "false")
        await user.click(button);
      await user.click(button);
      titles.push(
        screen.getByRole("heading", { level: 2, name: /Dec/ }).textContent,
      );
      await user.click(screen.getByRole("button", { name: "Done" }));
      expect(document.activeElement).toBe(button);
    }

    expect(buttons).toHaveLength(31);
    expect(titles.map((title) => Number(title?.split(" ").at(-1)))).toEqual(
      Array.from({ length: to - from + 1 }, (_, index) => from + index),
    );
    expect([titles[0], titles.at(-1)]).toEqual([first, last]);
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.keyboard("{Enter}");
    expect(day(last)).toBeDefined();
    await expectAccessible();
  },
);

test.each<{
  of: string;
  periods: readonly PeriodDates[];
  opens: string;
  title: string;
  shows: string;
}>([
  {
    of: "in a period shows its dates",
    periods: [["2026-12-04", "2026-12-08"]],
    opens: "Saturday, December 5, period",
    title: "Saturday, Dec 5",
    shows: "PeriodDec 4 to 8Edit",
  },
  {
    of: "in a period across two months names both",
    periods: [["2026-11-29", "2026-12-02"]],
    opens: "Tuesday, December 1, period",
    title: "Tuesday, Dec 1",
    shows: "PeriodNov 29 to Dec 2Edit",
  },
  {
    of: "that starts a period whose last day is unknown says so",
    periods: [["2026-12-19"]],
    opens: "Saturday, December 19, period",
    title: "Saturday, Dec 19",
    shows: "PeriodStarted Dec 19EditLast day not recorded yet.",
  },
  {
    of: "after a period whose last day is unknown belongs to none",
    periods: [["2026-12-19"]],
    opens: "Sunday, December 20",
    title: "Sunday, Dec 20",
    shows: "PeriodNone recordedRecord periodDon’t remember the dates?",
  },
  {
    of: "that is today can be recorded",
    periods: [],
    opens: "Tuesday, December 22, today",
    title: "Tuesday, Dec 22",
    shows: "PeriodNone recordedRecord period",
  },
  {
    of: "ahead in a period keeps Edit and says from when it can be logged",
    periods: [["2026-12-20", "2026-12-25"]],
    opens: "Thursday, December 24, period, ahead",
    title: "Thursday, Dec 24",
    shows: "PeriodDec 20 to 25EditYou can log this day from December 24.",
  },
  {
    of: "after today says from when one can be recorded",
    periods: [],
    opens: "Thursday, December 24",
    title: "Thursday, Dec 24",
    shows:
      "PeriodNone recordedYou can log this day or record a period from December 24.",
  },
])("a day $of", async ({ periods, opens, title, shows }) => {
  const { openDay, expectAccessible } = await renderCalendar(...periods);
  await openDay(opens);

  expect(day(title).textContent).toBe(`${title}Done${shows}`);
  await expectAccessible();
});

test("a press outside closes Record period and records nothing, but leaves day detail open, and a press inside closes none", async () => {
  const { user, openDay, tap } = await renderCalendar();
  const pressOutside = (popup: HTMLElement) =>
    user.click(popup.parentElement ?? popup);
  await openDay("Friday, December 11");
  const detail = day("Friday, Dec 11");
  await tap("Record period");
  const record = screen.getByRole("dialog", { name: "Record period" });
  await user.click(record);
  expect(sheet()).toBe(record);

  await pressOutside(record);
  expect(sheet()).toBeNull();
  expect(day("Friday, Dec 11")).toBe(detail);

  await pressOutside(detail);
  expect(day("Friday, Dec 11")).toBe(detail);

  await tap("Done");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(periodDays()).toEqual([]);
});

test("a period is recorded from its day with both days, announced and shown", async () => {
  const view = await renderCalendar();
  const choose = await openRecordPeriod(view);
  expect(dates()).toEqual(["First dayNovember 6", "Last dayNot recorded"]);
  expect(
    within(day("Record period")).getByRole("button", { pressed: true })
      .textContent,
  ).toBe("Last dayNot recorded");
  expect(
    screen.getByText("Leave the last day empty if you don’t know it."),
  ).toBeDefined();
  await choose("Tuesday, November 10");
  expect(dates()).toEqual(["First dayNovember 6", "Last dayNovember 10"]);
  expect(
    screen.getByRole("button", { name: "Friday, November 6, first day" }),
  ).toBeDefined();
  await view.expectAccessible();
  expect(screen.getByRole("status").textContent).toBe("");
  await choose("Save period");

  const detail = day("Friday, Nov 6");
  expect(await within(detail).findByText("Nov 6 to 10")).toBeDefined();
  expect(sheet()).toBeNull();
  expect(within(detail).getByRole("status").textContent).toBe("Saved");
  expect(document.activeElement?.textContent).toBe("Done");
  expect(await view.recorded()).toEqual([["2026-11-06", "2026-11-10"]]);
  await view.tap("Done");
  expect(periodDays()).toHaveLength(5);
});

test("the first day can be changed, and the opened day then has no period", async () => {
  const view = await renderCalendar();
  const choose = await openRecordPeriod(view);
  await choose(/^First day/);
  await choose("Tuesday, November 3");
  await choose(/^Last day/);
  await choose("Wednesday, November 4");
  await choose("Save period");

  expect(await screen.findByText("Saved")).toBeDefined();
  expect(within(day("Friday, Nov 6")).getByText("None recorded")).toBeDefined();
  expect(await view.recorded()).toEqual([["2026-11-03", "2026-11-04"]]);
});

test.each([
  ["never chosen", []],
  ["removed", ["Tuesday, November 10", "Remove last day"]],
])("a last day that was %s stays unknown", async (_, taps) => {
  const view = await renderCalendar();
  const choose = await openRecordPeriod(view);
  for (const name of taps) await choose(name);
  expect(dates()).toEqual(["First dayNovember 6", "Last dayNot recorded"]);
  await choose("Save period");

  expect(await screen.findByText("Started Nov 6")).toBeDefined();
  expect(await view.recorded()).toEqual([["2026-11-06", undefined]]);
});

test("Remove last day leaves the focus on the last day", async () => {
  const choose = await openRecordPeriod(await renderCalendar());
  await choose("Tuesday, November 10");
  await choose("Remove last day");

  expect(document.activeElement?.textContent).toBe("Last dayNot recorded");
});

test("Cancel saves nothing and returns to Record period", async () => {
  const view = await renderCalendar();
  const choose = await openRecordPeriod(view);
  await choose("Tuesday, November 10");
  await choose("Cancel");

  expect(sheet()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Record period");
  expect(await view.recorded()).toEqual([]);
});

const december: PeriodDates = ["2026-12-04", "2026-12-08"];

test.each<{
  refused: string;
  taps: readonly (string | RegExp)[];
  marked: string;
  title: string;
  detail: string;
}>([
  {
    refused: "a last day before the first",
    taps: ["Wednesday, December 9"],
    marked: "Last dayDecember 9!",
    title: "December 9 is before the first day",
    detail: "Nothing was saved. Choose December 10 or later.",
  },
  {
    refused: "a first day moved after the last",
    taps: ["Friday, December 11", /^First day/, "Monday, December 14"],
    marked: "Last dayDecember 11!",
    title: "December 11 is before the first day",
    detail: "Nothing was saved. Choose December 14 or later.",
  },
  {
    refused: "a last day more than 14 days ahead",
    taps: ["Next month", "Wednesday, January 6"],
    marked: "Last dayJanuary 6!",
    title: "January 6 is too far ahead",
    detail: "Nothing was saved. Choose January 5 or earlier.",
  },
  {
    refused: "a future first day",
    taps: [/^First day/, "Wednesday, December 23"],
    marked: "First dayDecember 23!",
    title: "December 23 is in the future",
    detail: "Nothing was saved. Choose today or an earlier day.",
  },
])(
  "$refused is refused with its reason and changes nothing",
  async ({ taps, marked, title, detail }) => {
    const view = await renderCalendar(december);
    const choose = await openRecordPeriod(
      view,
      "Thursday, December 10",
      "Thursday, Dec 10",
    );
    for (const name of taps) await choose(name);
    await choose("Save period");

    expect(await problem()).toEqual([title, detail]);
    expect(dates()).toContain(marked);
    expect(sheet()).not.toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(await view.recorded()).toEqual([december]);
    await view.expectAccessible();

    await choose(/ 12$/);
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

test("a failed save keeps both dates, and Retry saves them", async () => {
  const view = await renderCalendar();
  const choose = await openRecordPeriod(view);
  await choose("Tuesday, November 10");
  view.device.failing = true;
  await choose("Save period");

  expect(await problem()).toEqual([
    "Not saved",
    "November 6 to 10 are still chosen. Try again.",
  ]);
  expect(dates()).toEqual(["First dayNovember 6", "Last dayNovember 10!"]);
  expect(screen.getByRole("status").textContent).toBe("");
  expect(await view.recorded()).toEqual([]);

  view.device.failing = false;
  await choose("Retry");
  expect(await within(dayDetail()).findByText("Nov 6 to 10")).toBeDefined();
  expect(await view.recorded()).toEqual([["2026-11-06", "2026-11-10"]]);
});

async function openEditPeriod(
  view: Awaited<ReturnType<typeof renderCalendar>>,
) {
  await view.openDay("Saturday, December 5, period");
  await view.tap("Edit");
  return (name: string | RegExp) => {
    const sheets = screen.getAllByRole("dialog");
    return view.user.click(
      within(sheets.at(-1) ?? document.body).getByRole("button", { name }),
    );
  };
}
const question = () =>
  screen.queryByRole("dialog", { name: "Delete this period?" });

test("removing a recorded last day leaves it unknown, and Calendar marks only the first day", async () => {
  const view = await renderCalendar(december);
  const choose = await openEditPeriod(view);
  expect(dates()).toEqual(["First dayDecember 4", "Last dayDecember 8"]);
  await view.expectAccessible();
  await choose("Remove last day");
  expect(dates()).toEqual(["First dayDecember 4", "Last dayNot recorded"]);
  await choose("Save period");

  expect(await screen.findByText("Saved")).toBeDefined();
  expect(document.activeElement?.textContent).toBe("Done");
  expect(
    await within(day("Saturday, Dec 5")).findByText("None recorded"),
  ).toBeDefined();
  expect(await view.recorded()).toEqual([["2026-12-04", undefined]]);
  await view.tap("Done");
  expect(periodDays()).toEqual(["Friday, December 4, period"]);
});

test("Remove last day empties the recorded last day while the first day is chosen", async () => {
  const choose = await openEditPeriod(await renderCalendar(december));
  await choose(/^First day/);
  await choose("Remove last day");
  expect(dates()).toEqual(["First dayDecember 4", "Last dayNot recorded"]);
});

test("Delete period asks first, and confirming removes the period and announces it", async () => {
  const view = await renderCalendar(december);
  const choose = await openEditPeriod(view);
  await choose("Delete period");
  expect(question()?.textContent).toBe(
    "Delete this period?December 4 to 8 will be removed from your history. This can’t be undone.Delete periodCancel",
  );
  expect(document.activeElement).toBe(question());
  expect(await view.recorded()).toEqual([december]);
  await view.expectAccessible();
  await choose("Delete period");

  expect(await screen.findByText("Period deleted")).toBeDefined();
  expect(
    await within(day("Saturday, Dec 5")).findByText("None recorded"),
  ).toBeDefined();
  expect(question()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Done");
  expect(await view.recorded()).toEqual([]);
  await view.tap("Done");
  expect(periodDays()).toEqual([]);
});

test("cancelling the delete question changes nothing and returns to Edit", async () => {
  const view = await renderCalendar(december);
  const choose = await openEditPeriod(view);
  await choose("Delete period");
  await choose("Cancel");

  expect(question()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Edit");
  expect(screen.getByRole("status").textContent).toBe("");
  expect(await view.recorded()).toEqual([december]);
});

test.each<{
  refused: string;
  taps: readonly (string | RegExp)[];
  marked: string;
  title: string;
  detail: string;
}>([
  {
    refused: "a last day moved before the first",
    taps: ["Wednesday, December 2"],
    marked: "Last dayDecember 2!",
    title: "December 2 is before the first day",
    detail: "Nothing was saved. Choose December 4 or later.",
  },
  {
    refused: "a first day moved after the last",
    taps: [/^First day/, "Thursday, December 10"],
    marked: "Last dayDecember 8!",
    title: "December 8 is before the first day",
    detail: "Nothing was saved. Choose December 10 or later.",
  },
  {
    refused: "a last day moved more than 14 days ahead",
    taps: ["Next month", "Wednesday, January 6"],
    marked: "Last dayJanuary 6!",
    title: "January 6 is too far ahead",
    detail: "Nothing was saved. Choose January 5 or earlier.",
  },
  {
    refused: "a first day moved after today",
    taps: [/^First day/, "Thursday, December 24"],
    marked: "First dayDecember 24!",
    title: "December 24 is in the future",
    detail: "Nothing was saved. Choose today or an earlier day.",
  },
])(
  "a correction with $refused is refused and changes nothing",
  async ({ taps, marked, title, detail }) => {
    const later: PeriodDates = ["2026-12-15", "2026-12-17"];
    const view = await renderCalendar(december, later);
    const choose = await openEditPeriod(view);
    for (const name of taps) await choose(name);
    await choose("Save period");

    expect(await problem()).toEqual([title, detail]);
    expect(dates()).toContain(marked);
    expect(screen.getByRole("status").textContent).toBe("");
    expect(await view.recorded()).toEqual([december, later]);
  },
);

test.each([
  {
    refused: "save",
    taps: [],
    action: "Save period",
    detail: "Nothing was saved. Cancel to see its dates.",
  },
  {
    refused: "delete",
    taps: ["Delete period"],
    action: "Delete period",
    detail: "Nothing was deleted. Cancel to see its dates.",
  },
])(
  "a period changed in another tab refuses the $refused without Retry",
  async ({ taps, action, detail }) => {
    const view = await renderCalendar(december);
    const choose = await openEditPeriod(view);
    for (const name of taps) await choose(name);
    const read = await view.account.readPeriods();
    if (read.kind !== "read") throw new Error(read.kind);
    for (const { id, revision } of read.value)
      await commitForTest(
        view.account.setPeriodEnd({
          id,
          expectedRevision: revision,
          end: "2026-12-07",
        }),
      );
    await within(dayDetail()).findByText("Dec 4 to 7");
    await choose(action);

    expect(await problem()).toEqual([
      "Your period changed in another tab",
      detail,
    ]);
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(await view.recorded()).toEqual([["2026-12-04", "2026-12-07"]]);
  },
);

test.each([
  {
    failed: "save",
    taps: ["Monday, December 7", "Save period"],
    shows: ["Not saved", "December 4 to 7 are still chosen. Try again."],
    announced: "Saved",
    after: [["2026-12-04", "2026-12-07"]],
  },
  {
    failed: "delete",
    taps: ["Delete period", "Delete period"],
    shows: ["Not deleted", "December 4 to 8 is still recorded. Try again."],
    announced: "Period deleted",
    after: [],
  },
])(
  "a failed $failed of a recorded period says so, and Retry repeats it",
  async ({ taps, shows, announced, after }) => {
    const view = await renderCalendar(december);
    const choose = await openEditPeriod(view);
    view.device.failing = true;
    for (const name of taps) await choose(name);

    expect(await problem()).toEqual(shows);
    expect(screen.getByRole("status").textContent).toBe("");
    expect(await view.recorded()).toEqual([december]);
    await view.expectAccessible();

    view.device.failing = false;
    await choose("Retry");
    expect(await screen.findByText(announced)).toBeDefined();
    expect(await view.recorded()).toEqual(after);
  },
);

const overlap = () =>
  screen.getByRole("dialog", { name: "These dates overlap" });
const overlapRows = () =>
  within(overlap())
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);
const onTop =
  (view: Awaited<ReturnType<typeof renderCalendar>>) =>
  async (...names: (string | RegExp)[]) => {
    for (const name of names) {
      const sheets = screen.getAllByRole("dialog");
      await view.user.click(
        within(sheets.at(-1) ?? document.body).getByRole("button", { name }),
      );
    }
  };
const enterDecember6To9 = [
  "Record period",
  /^First day/,
  "Sunday, December 6",
  /^Last day/,
  "Wednesday, December 9",
  "Save period",
];

async function openOverlap() {
  const view = await renderCalendar(december);
  await view.openDay("Wednesday, December 9");
  const choose = onTop(view);
  await choose(...enterDecember6To9);
  await screen.findByRole("dialog", { name: "These dates overlap" });
  return { ...view, choose };
}

test("entered dates that overlap a recorded period open a dialog with both and change nothing", async () => {
  const view = await openOverlap();

  expect(overlapRows()).toEqual([
    "New entryDecember 6 to 9Edit",
    "Already recordedDecember 4 to 8Edit",
  ]);
  expect(overlap().textContent).toContain(
    "Nothing was saved. Edit one of these periods to fix it.",
  );
  expect(document.activeElement).toBe(overlap());
  expect(screen.queryByRole("alert")).toBeNull();
  expect(await view.recorded()).toEqual([december]);
  await view.expectAccessible();
});

test("a correction that overlaps two recorded periods is named Changed dates and lists each", async () => {
  const later: PeriodDates = ["2026-12-12", "2026-12-14"];
  const open: PeriodDates = ["2026-12-19"];
  const view = await renderCalendar(december, later, open);
  await view.openDay("Saturday, December 5, period");
  await onTop(view)("Edit", "Sunday, December 20", "Save period");
  await screen.findByRole("dialog", { name: "These dates overlap" });

  expect(overlapRows()).toEqual([
    "Changed datesDecember 4 to 20Edit",
    "Already recordedDecember 12 to 14Edit",
    "Already recordedStarted December 19Edit",
  ]);
  expect(await view.recorded()).toEqual([
    december,
    later,
    ["2026-12-19", undefined],
  ]);
});

test("Edit on the entered dates returns to the sheet with them", async () => {
  const view = await openOverlap();
  await view.choose("Edit December 6 to 9");

  expect(sheet()).not.toBeNull();
  expect(document.activeElement).toBe(sheet());
  expect(dates()).toEqual(["First dayDecember 6", "Last dayDecember 9"]);
  expect(await view.recorded()).toEqual([december]);
});

test.each([
  ["filled in again from the new start", [], "Last dayDecember 25"],
  ["still removed", ["Remove last day"], "Last dayNot recorded"],
])(
  "back from the overlap dialog, the last day is %s",
  async (_, taps, lastDay) => {
    const view = await renderCalendar(["2026-12-19", "2026-12-22"]);
    await commitForTest(view.account.setUsualPeriodLength({ days: 5 }));
    await view.openDay("Friday, December 18");
    const choose = onTop(view);
    await choose("Record period");
    await screen.findByText(/^Last day filled in/);
    await choose(/^First day/);
    await choose(...taps, "Sunday, December 20", "Save period");
    await screen.findByRole("dialog", { name: "These dates overlap" });
    await choose(/^Edit .*December 20/);
    await choose(/^First day/, "Monday, December 21");
    await act(
      () =>
        new Promise((resolve) => {
          onTestFinished(view.account.observeUsualPeriodLength(resolve));
        }),
    );

    expect(dates()).toEqual(["First dayDecember 21", lastDay]);
  },
);

test("Cancel in the overlap dialog saves nothing and returns to Record period", async () => {
  const view = await openOverlap();
  await view.choose("Cancel");

  expect(
    screen.queryByRole("dialog", { name: "These dates overlap" }),
  ).toBeNull();
  expect(document.activeElement?.textContent).toBe("Record period");
  expect(screen.getByRole("status").textContent).toBe("");
  expect(await view.recorded()).toEqual([december]);
});

test("deleting the overlapped period brings the unsaved dates back, ready to save", async () => {
  const view = await openOverlap();
  await view.choose("Edit December 4 to 8", "Delete period", "Delete period");
  await screen.findByRole("dialog", { name: "Record period" });

  expect(screen.getByRole("status").textContent).toBe("Period deleted");
  expect(dates()).toEqual(["First dayDecember 6", "Last dayDecember 9"]);
  expect(await view.recorded()).toEqual([]);
  await view.choose("Save period");
  expect(await within(dayDetail()).findByText("Dec 6 to 9")).toBeDefined();
  expect(await view.recorded()).toEqual([["2026-12-06", "2026-12-09"]]);
});

test("a correction left for the period it overlaps comes back when that one overlaps it in turn", async () => {
  const view = await renderCalendar(december, ["2026-12-12", "2026-12-14"]);
  await view.openDay("Saturday, December 5, period");
  const choose = onTop(view);
  await choose("Edit", "Sunday, December 13", "Save period");
  await screen.findByRole("dialog", { name: "These dates overlap" });
  await choose(
    "Edit December 12 to 14",
    /^First day/,
    "Tuesday, December 8",
    "Save period",
  );
  await screen.findByRole("dialog", { name: "These dates overlap" });
  await choose("Edit December 4 to 8");
  expect(dates()).toEqual(["First dayDecember 4", "Last dayDecember 13"]);

  await choose("Monday, December 7", "Save period");
  await screen.findByRole("button", { name: /^Last day ?December 14$/ });
  await choose("Save period");
  await screen.findByRole("button", { name: "Done" });
  expect(await view.recorded()).toEqual([
    ["2026-12-04", "2026-12-07"],
    ["2026-12-08", "2026-12-14"],
  ]);
});

test.each([
  { last: "Tuesday, December 15", labels: "345678910111213141516" },
  { last: "Wednesday, December 16", labels: "317" },
])("a timeline up to $last labels $labels", async ({ last, labels }) => {
  const view = await renderCalendar(december);
  await view.openDay("Wednesday, December 9");
  const choose = onTop(view);
  await choose("Record period", /^First day/, "Sunday, December 6");
  await choose(/^Last day/, last, "Save period");
  await screen.findByRole("dialog", { name: "These dates overlap" });

  expect(overlap().textContent).toContain(`fix it.${labels}New entry`);
});

test("leaving day detail or switching account ends the undo", async () => {
  const { openDay, rerender, tap, user } = await renderCalendar();
  const opened = "Saturday, December 5";
  const removeSevereHeadache = async () => {
    await user.click(await screen.findByRole("button", { name: "Headache" }));
    await tap("Severe");
    await screen.findByText("Saved");
    await tap("Remove Headache");
    await screen.findByRole("button", { name: "Undo" });
  };
  await openDay(opened);
  await removeSevereHeadache();
  await tap("Done");
  await user.click(
    await screen.findByRole("button", { name: /Saturday, December 5/ }),
  );
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();

  await removeSevereHeadache();
  const other = await openTestAccount({
    accountId: "account-test-2",
    clock: localClock("2026-12-22", "12:00", "UTC"),
  });
  onTestFinished(other.close);
  rerender(<CalendarTab account={other.account} />);
  await screen.findByRole("heading", { level: 1 });
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});
