import { webRoutes } from "@bloom/contracts/web-routes";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { act, fireEvent, screen } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import type {
  AccountSession,
  LocalStoreOptions,
  LoggedDays,
  PeriodHistory,
} from "../local";
import {
  commitForTest,
  openTestAccount,
  type PeriodDates,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { fakeReadiness } from "../test-support/fake-readiness.ts";
import { renderComponent } from "../test-support/render-component.ts";
import type { AccessState } from "./access-state.ts";
import { App } from "./app.tsx";

const doNothing = () => undefined;
const finish = () => Promise.resolve();

function watchedReads<T>() {
  const checks = new Set<() => void>();
  let latest: T | undefined;
  return {
    add: (value: T) => {
      latest = value;
      for (const check of checks) check();
    },
    until: (holds: (value: T) => boolean) =>
      act(
        () =>
          new Promise<void>((resolve) => {
            const check = () => {
              if (latest !== undefined && holds(latest)) resolve();
            };
            checks.add(check);
            check();
          }),
      ),
  };
}

const testAccount = (...periods: PeriodDates[]) => accountOn({}, ...periods);

async function accountOn(
  {
    clock = localClock("2026-12-22", "12:00", "UTC"),
    ...options
  }: LocalStoreOptions & { readonly accountId?: string },
  ...periods: PeriodDates[]
) {
  const { account, close } = await openTestAccount({ clock, ...options });
  onTestFinished(close);
  await commitForTest(account.closeOnboarding());
  for (const period of periods) await recordPeriodForTest(account, period);
  await commitForTest(
    account.setObservationField({
      date: "2026-12-15",
      field: "spotting",
      value: "spotting-noticed",
    }),
  );
  const histories = watchedReads<PeriodHistory>();
  const loggedDays = watchedReads<LoggedDays>();
  const forecastsInFlight = watchedReads<number>();
  let inFlight = 0;
  const watched: AccountSession = {
    ...account,
    readForecast: async () => {
      forecastsInFlight.add((inFlight += 1));
      const forecast = await account.readForecast();
      forecastsInFlight.add((inFlight -= 1));
      return forecast;
    },
    observePeriods: (listener, range) =>
      account.observePeriods((result) => {
        listener(result);
        if (result.kind === "read") histories.add(result.value);
      }, range),
    observeLoggedDays: (listener, range) =>
      account.observeLoggedDays((result) => {
        listener(result);
        if (result.kind === "read") loggedDays.add(result.value);
      }, range),
  };
  return {
    account: watched,
    histories,
    loggedDays,
    forecastsRead: () => forecastsInFlight.until((count) => count === 0),
    launched: async () => {
      await histories.until(() => true);
      await forecastsInFlight.until((count) => count === 0);
      await loggedDays.until(() => true);
    },
  };
}

const opened = (account: AccountSession): ReturnType<AccessState["view"]> => ({
  kind: "opened",
  account,
  session: "valid",
  problem: undefined,
  attempt: 0,
});

function renderTabs(path: string, account: AccountSession, opening = false) {
  window.history.replaceState(null, "", path);
  let view: ReturnType<AccessState["view"]> = opening
    ? { kind: "opening" }
    : opened(account);
  const listeners = new Set<() => void>();
  const access: AccessState = {
    view: () => view,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    open: finish,
    refresh: finish,
    startSignIn: finish,
    dismissProblem: doNothing,
    signOut: finish,
    isOnline: () => true,
    close: doNothing,
  };
  renderComponent(<App access={access} readiness={fakeReadiness("ready")} />);
  return (next: typeof view) => {
    act(() => {
      view = next;
      for (const listener of listeners) listener();
    });
  };
}

function pressBeforeAnyRead(role: "link" | "button", name: string) {
  act(() => {
    screen.getByRole(role, { name }).click();
  });
}

async function goBackFromSettings() {
  const moved = new Promise((resolve) => {
    window.addEventListener("popstate", resolve, { once: true });
  });
  pressBeforeAnyRead("link", "Today");
  await act(async () => {
    await moved;
  });
}

const title = () => screen.queryByRole("heading", { level: 1 })?.textContent;
const day = (name: string) => screen.queryByRole("button", { name });

const december: PeriodDates = ["2026-12-04", "2026-12-08"];
const todayTitle = "Your last period December 4 to 8";
const inPeriod = "Saturday, December 5, period";
const withSpotting = "Tuesday, December 15, spotting";
const failureTitle = "Bloom could not open its storage";

async function pendingTabs(path: string) {
  const { account } = await testAccount(december);
  let sendPeriods: Parameters<AccountSession["observePeriods"]>[0] = doNothing;
  let sendLogged: Parameters<AccountSession["observeLoggedDays"]>[0] =
    doNothing;
  let sendSymptoms: Parameters<AccountSession["observeSymptoms"]>[0] =
    doNothing;
  const forecast = await account.readForecast();
  const waiting: AccountSession = {
    ...account,
    readForecast: () => Promise.resolve(forecast),
    observePeriods: (listener) => {
      sendPeriods = listener;
      return doNothing;
    },
    observeLoggedDays: (listener) => {
      sendLogged = listener;
      return doNothing;
    },
    observeSymptoms: (listener) => {
      sendSymptoms = listener;
      return doNothing;
    },
  };
  const show = renderTabs(path, waiting, true);
  expect(screen.getAllByRole("status")).toHaveLength(1);
  expect(screen.getByRole("status").textContent).toBe("Opening Bloom");
  show(opened(waiting));
  const main = screen.getByRole("main");
  const shapes = () => main.querySelectorAll(".history-placeholder");
  const hiddenAndInert = () => {
    expect(shapes().length).toBeGreaterThan(0);
    for (const shape of shapes()) {
      expect(shape.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(shape.querySelector("button, a, input, [tabindex]")).toBeNull();
      expect(shape.matches("button, a, input, [tabindex]")).toBe(false);
    }
    expect(screen.queryByRole("status")).toBeNull();
    expect(day("Tuesday, December 22, today")).toBeNull();
  };
  hiddenAndInert();
  expect(screen.getByRole("navigation", { name: "Main" })).toBeDefined();
  return {
    shapes,
    hiddenAndInert,
    readPeriods: async () => {
      await act(async () => {
        sendPeriods({
          kind: "read",
          value: {
            accountId: account.accountId,
            dataRevision: 0,
            periods: [],
            gaps: [],
          },
        });
        await Promise.resolve();
      });
    },
    readLogged: () => {
      act(() => {
        sendLogged({
          kind: "read",
          value: { accountId: account.accountId, dataRevision: 0, days: [] },
        });
      });
    },
    readSymptoms: () => {
      act(() => {
        sendSymptoms({
          kind: "read",
          value: {
            accountId: account.accountId,
            dataRevision: 0,
            symptoms: [],
          },
        });
      });
    },
  };
}

test("Today shows known text and inert, hidden placeholders until history arrives, adding no launch status", async () => {
  const { shapes, readPeriods } = await pendingTabs(webRoutes.today);
  expect(screen.getByText("Tuesday, December 22")).toBeDefined();
  expect(screen.getByRole("link", { name: "Settings" })).toBeDefined();
  expect(screen.getByRole("heading", { name: "Log today" })).toBeDefined();
  expect(screen.queryByRole("button")).toBeNull();
  await readPeriods();
  expect(title()).toBe("Hi, I’m Bloom");
  expect(screen.queryByRole("heading", { name: "Log today" })).toBeNull();
  expect(shapes()).toHaveLength(0);
});

test("Calendar keeps inert, hidden placeholders until periods and logged days arrive, adding no launch status", async () => {
  const { shapes, hiddenAndInert, readPeriods, readLogged } = await pendingTabs(
    webRoutes.calendar,
  );
  expect(title()).toBe("December 2026");
  expect(screen.queryByText("Key")).toBeNull();
  expect(screen.queryByText("What do the marks mean?")).toBeNull();
  await readPeriods();
  hiddenAndInert();
  readLogged();
  expect(day("Tuesday, December 22, today")).not.toBeNull();
  await screen.findByText("Nothing logged today");
  expect(shapes()).toHaveLength(0);
});

test("Insights shows its title and inert, hidden placeholders until periods and symptoms arrive, and never again on return", async () => {
  const { shapes, hiddenAndInert, readPeriods, readSymptoms } =
    await pendingTabs(webRoutes.insights);
  expect(title()).toBe("Insights");
  expect(screen.queryByRole("region")).toBeNull();
  await readPeriods();
  hiddenAndInert();
  readSymptoms();
  expect(screen.getByRole("region", { name: "No periods yet" })).toBeDefined();
  expect(shapes()).toHaveLength(0);
  pressBeforeAnyRead("link", "Today");
  pressBeforeAnyRead("link", "Insights");
  expect(shapes()).toHaveLength(0);
});

test("returning to Today from another tab or Settings shows its history at once", async () => {
  const { account, launched } = await testAccount(december);
  renderTabs(webRoutes.today, account);
  await launched();

  pressBeforeAnyRead("link", "Insights");
  expect(title()).toBe("Insights");
  pressBeforeAnyRead("link", "Today");
  expect(title()).toBe(todayTitle);

  pressBeforeAnyRead("link", "Settings");
  expect(title()).toBe("Settings");
  await goBackFromSettings();
  expect(title()).toBe(todayTitle);
});

test("returning to Calendar shows the month the user left, with its periods and markers at once", async () => {
  const { account, loggedDays, launched } = await testAccount(
    ["2026-11-20", "2026-11-24"],
    december,
  );
  await commitForTest(
    account.setObservationField({
      date: "2026-11-10",
      field: "spotting",
      value: "spotting-noticed",
    }),
  );
  renderTabs(webRoutes.calendar, account);
  await launched();

  pressBeforeAnyRead("link", "Insights");
  pressBeforeAnyRead("link", "Calendar");
  expect(title()).toBe("December 2026");
  expect(day(inPeriod)).not.toBeNull();
  expect(day(withSpotting)).not.toBeNull();

  pressBeforeAnyRead("button", "Previous month");
  await loggedDays.until(({ days }) => days[0]?.date === "2026-11-10");
  for (const away of ["Insights", "Settings"]) {
    if (away === "Settings") {
      pressBeforeAnyRead("link", "Today");
      pressBeforeAnyRead("link", "Settings");
      await goBackFromSettings();
    } else pressBeforeAnyRead("link", away);
    pressBeforeAnyRead("link", "Calendar");
    expect(title()).toBe("November 2026");
    expect(day("Saturday, November 21, period")).not.toBeNull();
    expect(day("Tuesday, November 10, spotting")).not.toBeNull();
  }
});

test("the first visit to Calendar after Today's launch shows periods and markers at once", async () => {
  const { account, launched } = await testAccount(december);
  renderTabs(webRoutes.today, account);
  await launched();

  pressBeforeAnyRead("link", "Calendar");

  expect(day(inPeriod)).not.toBeNull();
  expect(day(withSpotting)).not.toBeNull();
});

test("the logged days are read only once Today shows its history", async () => {
  const { account, launched } = await testAccount(december);
  const shownAtRead: unknown[] = [];
  renderTabs(webRoutes.today, {
    ...account,
    observeLoggedDays: (listener, range) => {
      shownAtRead.push(title());
      return account.observeLoggedDays(listener, range);
    },
  });
  await launched();

  expect(shownAtRead).toEqual([todayTitle]);
});

test("another month shows its days and periods before its markers are read", async () => {
  const { account, launched } = await testAccount(
    ["2026-11-20", "2026-11-24"],
    december,
  );
  renderTabs(webRoutes.calendar, {
    ...account,
    observeLoggedDays: (listener, range) =>
      range.from === "2026-11-01"
        ? doNothing
        : account.observeLoggedDays(listener, range),
  });
  await launched();

  pressBeforeAnyRead("button", "Previous month");

  expect(title()).toBe("November 2026");
  expect(day("Saturday, November 21, period")).not.toBeNull();
  expect(day("Monday, November 30")).not.toBeNull();

  pressBeforeAnyRead("button", "Monday, November 30");
  expect(document.querySelectorAll(".history-placeholder")).toHaveLength(1);
  expect(screen.queryByText("Nothing logged")).toBeNull();
});

test("a change saved while a tab is hidden shows on the return to it", async () => {
  const { account, histories, loggedDays, forecastsRead, launched } =
    await testAccount();
  renderTabs(webRoutes.today, account);
  await launched();
  pressBeforeAnyRead("link", "Insights");

  await recordPeriodForTest(account, december);
  await commitForTest(
    account.setObservationField({
      date: "2026-12-17",
      field: "energy",
      value: "low",
    }),
  );
  const saved = await account.readStatus();
  if (saved.kind !== "read") throw new Error(saved.kind);
  await histories.until(
    ({ dataRevision }) => dataRevision === saved.value.dataRevision,
  );
  await forecastsRead();
  await loggedDays.until(({ days }) => days.length === 2);

  pressBeforeAnyRead("link", "Today");
  expect(title()).toBe(todayTitle);
  pressBeforeAnyRead("link", "Calendar");
  expect(day(inPeriod)).not.toBeNull();
  expect(day("Thursday, December 17, logged")).not.toBeNull();
});

test("after an account change or loss of access, nothing of the previous account shows", async () => {
  const first = await testAccount(december);
  const second = await testAccount();
  const show = renderTabs(webRoutes.calendar, first.account);
  await first.launched();
  expect(day(inPeriod)).not.toBeNull();

  show(opened(second.account));
  expect(day(inPeriod)).toBeNull();
  expect(day(withSpotting)).toBeNull();
  pressBeforeAnyRead("link", "Today");
  expect(title()).not.toBe(todayTitle);
  await second.launched();
  expect(title()).toBe("Hi, I’m Bloom");

  show({ kind: "access-removed" });
  expect(title()).toBe("Your access has ended");
});

test("a failed history read keeps its message on both tabs, even when a later read succeeds", async () => {
  const { account } = await testAccount(december);
  const listeners: Parameters<AccountSession["observePeriods"]>[0][] = [];
  renderTabs(webRoutes.today, {
    ...account,
    observePeriods: (listener) => {
      if (listeners.push(listener) === 1)
        listener({ kind: "storage-failed", code: "unavailable" });
      else account.observePeriods(listener);
      return doNothing;
    },
  });
  expect(title()).toBe(failureTitle);

  const read = await account.readPeriods();
  if (read.kind !== "read") throw new Error(read.kind);
  act(() => {
    listeners[0]?.({
      kind: "read",
      value: {
        accountId: account.accountId,
        dataRevision: 1,
        periods: read.value,
        gaps: [],
      },
    });
  });

  expect(title()).toBe(failureTitle);
  pressBeforeAnyRead("link", "Calendar");
  expect(title()).toBe(failureTitle);
  pressBeforeAnyRead("link", "Today");
  expect(title()).toBe(failureTitle);
  expect(listeners).toHaveLength(1);
});

test("a failed read of the logged days shows only on Calendar", async () => {
  const { account } = await testAccount(december);
  renderTabs(webRoutes.today, {
    ...account,
    observeLoggedDays: (listener) => {
      listener({ kind: "storage-failed", code: "unavailable" });
      return doNothing;
    },
  });
  await screen.findByRole("heading", { name: todayTitle });

  pressBeforeAnyRead("link", "Calendar");
  expect(title()).toBe(failureTitle);
  pressBeforeAnyRead("link", "Today");
  expect(title()).toBe(todayTitle);
});

test("a failed read of the symptoms shows only on Insights and keeps its message when a later read succeeds", async () => {
  const { account } = await testAccount(december);
  let send: Parameters<AccountSession["observeSymptoms"]>[0] = doNothing;
  renderTabs(webRoutes.today, {
    ...account,
    observeSymptoms: (listener) => {
      send = listener;
      listener({ kind: "storage-failed", code: "unavailable" });
      return doNothing;
    },
  });
  await screen.findByRole("heading", { name: todayTitle });

  pressBeforeAnyRead("link", "Insights");
  expect(title()).toBe(failureTitle);
  act(() => {
    send({
      kind: "read",
      value: { accountId: account.accountId, dataRevision: 1, symptoms: [] },
    });
  });
  expect(title()).toBe(failureTitle);
  pressBeforeAnyRead("link", "Today");
  expect(title()).toBe(todayTitle);
});

const page = document.documentElement;

function scrollDown() {
  page.scrollTop = 120;
  fireEvent.scroll(document);
}

async function calendarOnNewYearsEve() {
  const device = { clock: localClock("2026-12-31", "12:00", "UTC") };
  const { account, launched } = await accountOn({
    clock: {
      epochMilliseconds: () => device.clock.epochMilliseconds(),
      timeZone: () => "UTC",
    },
  });
  renderTabs(webRoutes.calendar, account);
  await launched();
  return {
    startNewYear: () => {
      device.clock = localClock("2027-01-01", "08:00", "UTC");
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
    },
  };
}

test("tapping Calendar while it is open returns to today's month at the top, and tapping another open tab keeps Calendar's month", async () => {
  const { account, launched } = await testAccount();
  renderTabs(webRoutes.calendar, account);
  await launched();

  pressBeforeAnyRead("button", "Previous month");
  scrollDown();
  pressBeforeAnyRead("link", "Calendar");
  expect(title()).toBe("December 2026");
  expect(page.scrollTop).toBe(0);

  pressBeforeAnyRead("button", "Previous month");
  for (const name of ["Insights", "Insights", "Calendar"])
    pressBeforeAnyRead("link", name);
  expect(title()).toBe("November 2026");
});

const selectedDay = () =>
  screen.queryByRole("button", { pressed: true })?.querySelector(".sr-only")
    ?.textContent;

test("today is selected again after the Calendar tab and after leaving Calendar", async () => {
  const { account, launched } = await testAccount();
  renderTabs(webRoutes.calendar, account);
  await launched();
  const today = "Tuesday, December 22, today";
  for (const tabs of [["Calendar"], ["Insights", "Calendar"]]) {
    pressBeforeAnyRead("button", "Monday, December 14");
    expect(selectedDay()).toBe("Monday, December 14");
    for (const name of tabs) pressBeforeAnyRead("link", name);
    expect(selectedDay(), tabs.join()).toBe(today);
  }
});

test("when the date changes while Calendar is on screen, the new day is selected", async () => {
  const device = { clock: localClock("2026-12-22", "12:00", "UTC") };
  const { account, launched } = await accountOn({
    clock: {
      epochMilliseconds: () => device.clock.epochMilliseconds(),
      timeZone: () => "UTC",
    },
  });
  renderTabs(webRoutes.calendar, account);
  await launched();
  pressBeforeAnyRead("button", "Monday, December 14");

  device.clock = localClock("2026-12-23", "08:00", "UTC");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });

  expect(selectedDay()).toBe("Wednesday, December 23, today");
});

test("when the date changed since the user left Calendar, it opens on today's month at the top", async () => {
  const { startNewYear } = await calendarOnNewYearsEve();
  pressBeforeAnyRead("button", "Previous month");
  scrollDown();
  pressBeforeAnyRead("link", "Insights");
  startNewYear();

  pressBeforeAnyRead("link", "Calendar");

  expect(title()).toBe("January 2027");
  expect(page.scrollTop).toBe(0);
});

test("when the date changes while Calendar is on screen, the shown month stays, also after leaving that day", async () => {
  const { startNewYear } = await calendarOnNewYearsEve();

  startNewYear();
  expect(title()).toBe("December 2026");

  pressBeforeAnyRead("link", "Insights");
  pressBeforeAnyRead("link", "Calendar");
  expect(title()).toBe("December 2026");
});

test("after an account change, every tab starts at its start", async () => {
  const first = await testAccount(december);
  const second = await accountOn({ accountId: "account-test-2" });
  const show = renderTabs(webRoutes.today, first.account);
  await first.launched();
  for (const name of ["Insights", "Today", "Calendar"]) {
    pressBeforeAnyRead("link", name);
    scrollDown();
  }
  pressBeforeAnyRead("button", "Previous month");

  show(opened(second.account));
  await second.launched();

  expect(title()).toBe("December 2026");
  expect(page.scrollTop).toBe(0);
  for (const name of ["Insights", "Today", "Calendar"]) {
    pressBeforeAnyRead("link", name);
    expect(page.scrollTop, name).toBe(0);
  }
});
