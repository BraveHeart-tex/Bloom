import { webRoutes } from "@bloom/contracts/web-routes";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { act, screen } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession, LoggedDays, PeriodHistory } from "../local";
import {
  commitForTest,
  openTestAccount,
  type PeriodDates,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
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

async function testAccount(...periods: PeriodDates[]) {
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
  });
  onTestFinished(close);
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
  const watched: AccountSession = {
    ...account,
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
    launched: async () => {
      await histories.until(() => true);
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

function renderTabs(path: string, account: AccountSession) {
  window.history.replaceState(null, "", path);
  let view = opened(account);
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
  renderComponent(<App access={access} />);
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

const title = () => screen.queryByRole("heading", { level: 1 })?.textContent;
const day = (name: string) => screen.queryByRole("button", { name });

const december: PeriodDates = ["2026-12-04", "2026-12-08"];
const todayTitle = "Your last period December 4 to 8";
const inPeriod = "Saturday, December 5, period";
const withSpotting = "Tuesday, December 15, spotting";
const failureTitle = "Bloom could not open its storage";

test("returning to Today from another tab or Settings shows its history at once", async () => {
  const { account, launched } = await testAccount(december);
  renderTabs(webRoutes.today, account);
  await launched();

  for (const away of ["Insights", "Settings"]) {
    pressBeforeAnyRead("link", away);
    expect(title()).toBe(away);
    pressBeforeAnyRead("link", "Today");
    expect(title()).toBe(todayTitle);
  }
});

test("returning to Calendar shows its periods and markers at once, also after another month was open", async () => {
  const { account, launched } = await testAccount(december);
  renderTabs(webRoutes.calendar, account);
  await launched();

  pressBeforeAnyRead("button", "Previous month");
  for (const away of [["Insights"], ["Today", "Settings", "Today"]]) {
    for (const name of away) pressBeforeAnyRead("link", name);
    pressBeforeAnyRead("link", "Calendar");
    expect(title()).toBe("December 2026");
    expect(day(inPeriod)).not.toBeNull();
    expect(day(withSpotting)).not.toBeNull();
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
});

test("a change saved while a tab is hidden shows on the return to it", async () => {
  const { account, histories, loggedDays, launched } = await testAccount();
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
  await histories.until(({ periods }) => periods[0]?.end === "2026-12-08");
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
