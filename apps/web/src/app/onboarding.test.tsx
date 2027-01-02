import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { act, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import {
  dumpAccountStores,
  quotaExceeded,
  testAccountId,
} from "../local/test-support/account-stores";
import { openTestAccount } from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { useHistory } from "./history.ts";
import { Today } from "./today.tsx";

function TodayTab({ account }: { readonly account: AccountSession }) {
  return <Today account={account} history={useHistory(account)} />;
}

async function newAccount() {
  const device = { failing: false, failuresLeft: 0 };
  const { account, storage, close } = await openTestAccount({
    clock: localClock("2026-12-31", "12:00", "UTC"),
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
        if (device.failuresLeft > 0) {
          device.failuresLeft -= 1;
          quotaExceeded();
        }
      },
    },
  });
  onTestFinished(close);
  const saved = async () => {
    const { periods = [], settings = [] } = await dumpAccountStores(
      storage,
      testAccountId,
    );
    return { periods, settings };
  };
  return { account, device, saved };
}

function renderToday(account: AccountSession) {
  const rendered = renderComponent(
    <MemoryRouter>
      <main>
        <TodayTab account={account} />
      </main>
    </MemoryRouter>,
  );
  const tap = (name: string | RegExp) => rendered.user.click(button(name));
  return { ...rendered, tap };
}

async function openOnboarding() {
  const opened = await newAccount();
  const rendered = renderToday(opened.account);
  await question(1);
  return { ...opened, ...rendered };
}

const titles = {
  1: "When did your last period start?",
  2: "How long does your period usually last?",
  3: "How long is your cycle?",
};
async function question(number: 1 | 2 | 3) {
  const sheet = await screen.findByRole("dialog", { name: titles[number] });
  expect(sheet.textContent).toContain(`Question ${String(number)} of 3`);
  return sheet;
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const wheel = (name: string) => screen.getByRole("slider", { name });
const december29 = "Tuesday, December 29";
const nothing = { periods: [], settings: [] };
const recorded = [expect.objectContaining({ start: "2026-12-29" })];
const focusOnToday = () =>
  screen.findByText("Record period", { selector: "button:focus" });

async function expectNotAskedAgain(account: AccountSession) {
  expect(await account.readOnboarding()).toEqual({
    kind: "read",
    value: { isDue: false },
  });
}

test("onboarding opens over Today only after the history is read", async () => {
  const { account } = await newAccount();
  let hasAsked = false;
  let sendPeriods: Parameters<AccountSession["observePeriods"]>[0] = () =>
    undefined;
  const { expectAccessible } = renderToday({
    ...account,
    observePeriods: (listener) => {
      sendPeriods = listener;
      return () => undefined;
    },
    readOnboarding: () => {
      hasAsked = true;
      return account.readOnboarding();
    },
  });
  expect(hasAsked).toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();

  act(() => {
    sendPeriods({
      kind: "read",
      value: {
        accountId: account.accountId,
        dataRevision: 0,
        periods: [],
        gaps: [],
      },
    });
  });

  const sheet = await question(1);
  expect(sheet.textContent).toContain("Choose its first day.");
  expect(sheet.textContent).toContain(
    "Not sure? Skip it. You can add it later in Calendar.",
  );
  await expectAccessible();
});

test("Save is disabled until a day is chosen, then names it", async () => {
  const { tap } = await openOnboarding();
  expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  expect(button("Save").hasAttribute("disabled")).toBe(true);

  await tap(december29);

  expect(button("Save December 29").hasAttribute("disabled")).toBe(false);
});

test("a first day after today is refused with the Record period message", async () => {
  const { tap, saved } = await openOnboarding();
  await tap("Next month");
  await tap("Tuesday, January 5");
  await tap("Save January 5");

  expect((await screen.findByRole("alert")).textContent).toBe(
    "!January 5 is in the futureNothing was saved. Choose today or an earlier day.",
  );
  expect(await saved()).toEqual(nothing);
});

test("skipping every question saves nothing, and the sheet does not open again", async () => {
  const { account, tap, saved, rerender } = await openOnboarding();
  await tap(december29);
  await tap("Skip");
  await question(2);
  await tap("Skip");
  await question(3);
  await tap("Skip");

  expect(await focusOnToday()).toBeDefined();
  expect(await saved()).toEqual(nothing);
  await expectNotAskedAgain(account);

  rerender(<p>Another tab</p>);
  rerender(
    <MemoryRouter>
      <TodayTab account={account} />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Record period" });
  await act(() => account.readOnboarding());
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("closing after the first answer keeps the saved start and nothing else", async () => {
  const { account, tap, saved } = await openOnboarding();
  await tap(december29);
  await tap("Save December 29");
  await question(2);
  await tap("Close");

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Your period started December 29",
    }),
  ).toBeDefined();
  expect(await saved()).toEqual({ periods: recorded, settings: [] });
  await expectNotAskedAgain(account);
});

test("closing is remembered when its first save fails", async () => {
  const { account, device } = await newAccount();
  const remembered = Promise.withResolvers<undefined>();
  const { tap } = renderToday({
    ...account,
    closeOnboarding: async () => {
      const result = await account.closeOnboarding();
      if (result.kind === "committed") remembered.resolve(undefined);
      return result;
    },
  });
  await question(1);
  device.failuresLeft = 1;
  await tap("Close");
  await remembered.promise;
  expect(device.failuresLeft).toBe(0);
  await expectNotAskedAgain(account);
});

test("Escape closes onboarding for good, like Close", async () => {
  const { account, user } = await openOnboarding();
  await user.keyboard("{Escape}");
  expect(await focusOnToday()).toBeDefined();
  await expectNotAskedAgain(account);
});

test("the wheels start on 4 and 28, and each length is saved only when confirmed", async () => {
  const { account, tap, saved, expectAccessible } = await openOnboarding();
  await tap("Skip");
  const second = await question(2);
  expect(document.activeElement).toBe(second);
  expect(wheel("Usual period length").getAttribute("aria-valuetext")).toBe(
    "4 days",
  );
  expect(second.textContent).not.toContain("Last day");
  await expectAccessible();
  expect(await saved()).toEqual(nothing);
  await tap("Save 4 days");

  await question(3);
  expect(wheel("Cycle length").getAttribute("aria-valuetext")).toBe("28 days");
  await expectAccessible();
  const usual = { key: "usual-period-length", days: 4 };
  expect(await saved()).toEqual({ periods: [], settings: [usual] });
  await tap("Save 28 days");

  expect(await focusOnToday()).toBeDefined();
  const { settings } = await saved();
  expect(settings).toHaveLength(2);
  expect(settings).toContainEqual({ key: "cycle-length", days: 28 });
  await expectNotAskedAgain(account);
});

test("a failed save on each question keeps the answer, says what is still not set and offers Retry", async () => {
  const { device, tap, saved, expectAccessible } = await openOnboarding();
  const expectNotSaved = async (detail: string) => {
    expect((await screen.findByRole("alert")).textContent).toBe(
      `!Not saved${detail}`,
    );
    await expectAccessible();
  };
  const retry = async () => {
    device.failing = false;
    await tap("Retry");
  };

  device.failing = true;
  await tap(december29);
  await tap("Save December 29");
  await expectNotSaved("Your period is still not recorded. Try again.");
  expect(button(december29).getAttribute("aria-pressed")).toBe("true");
  await retry();

  await question(2);
  device.failing = true;
  const usual = wheel("Usual period length");
  usual.scrollTop = 0;
  fireEvent.scroll(usual);
  await tap("Save 1 day");
  await expectNotSaved("Your usual period length is still not set. Try again.");
  expect(usual.getAttribute("aria-valuetext")).toBe("1 day");
  await retry();

  await question(3);
  device.failing = true;
  await tap("Save 28 days");
  await expectNotSaved("Your cycle length is still not set. Try again.");
  expect(wheel("Cycle length").getAttribute("aria-valuetext")).toBe("28 days");
  await retry();

  expect(
    await screen.findByText("Add last day", { selector: "button *, button" }),
  ).toBeDefined();
  const { periods, settings } = await saved();
  expect(periods).toEqual(recorded);
  expect(settings).toHaveLength(2);
});

function turnTo(days: number) {
  const usual = wheel("Usual period length");
  usual.scrollTop = (days - 1) * 44;
  fireEvent.scroll(usual);
}

async function openLengthAfterStart() {
  const opened = await openOnboarding();
  await opened.tap(december29);
  await opened.tap("Save December 29");
  return { ...opened, sheet: await question(2) };
}

const lastDayPanel = (day: string) =>
  `Last daySaving adds it to your period${day}`;

test("the last day follows the number, and is saved with the length", async () => {
  const { tap, saved, sheet, expectAccessible } = await openLengthAfterStart();
  expect(sheet.textContent).toContain(lastDayPanel("January 1"));
  await expectAccessible();
  turnTo(3);
  expect(sheet.textContent).toContain(lastDayPanel("December 31"));
  turnTo(5);
  expect(sheet.textContent).toContain(lastDayPanel("January 2"));
  expect(await saved()).toEqual({ periods: recorded, settings: [] });
  await tap("Save 5 days");

  await question(3);
  expect(await saved()).toEqual({
    periods: [
      expect.objectContaining({ start: "2026-12-29", end: "2027-01-02" }),
    ],
    settings: [{ key: "usual-period-length", days: 5 }],
  });
});

test("a last day before today is neither shown nor saved", async () => {
  const { tap, saved, sheet } = await openLengthAfterStart();
  turnTo(2);
  expect(sheet.textContent).not.toContain("Last day");
  await tap("Save 2 days");

  await question(3);
  const { periods, settings } = await saved();
  expect(periods).toEqual(recorded);
  expect(periods[0]).not.toHaveProperty("end");
  expect(settings).toEqual([{ key: "usual-period-length", days: 2 }]);
});

test("a failed save keeps the number and the last day, and Retry saves both", async () => {
  const { device, tap, saved, sheet, expectAccessible } =
    await openLengthAfterStart();
  device.failing = true;
  await tap("Save 4 days");
  expect((await screen.findByRole("alert")).textContent).toBe(
    "!Not savedYour usual period length and last day are still not set. Try again.",
  );
  expect(wheel("Usual period length").getAttribute("aria-valuetext")).toBe(
    "4 days",
  );
  expect(sheet.textContent).toContain(lastDayPanel("January 1"));
  await expectAccessible();

  device.failing = false;
  await tap("Retry");
  await question(3);
  expect(await saved()).toMatchObject({
    periods: [{ end: "2027-01-01" }],
    settings: [{ days: 4 }],
  });
});

test("after the period changed elsewhere the last day goes, and Save stores only the length", async () => {
  const { account, tap, saved, sheet, expectAccessible } =
    await openLengthAfterStart();
  const read = await account.readPeriods();
  const [period] = read.kind === "read" ? read.value : [];
  const corrected = await act(() =>
    account.correctPeriodDates({
      id: period?.id ?? "",
      expectedRevision: 1,
      start: "2026-12-30",
    }),
  );
  expect(corrected.kind).toBe("committed");
  await tap("Save 4 days");
  expect((await screen.findByRole("alert")).textContent).toBe(
    "!Your history changed in another tabNothing was saved. Save again to set only the length.",
  );
  expect(sheet.textContent).not.toContain("Last day");
  await expectAccessible();
  const { periods, settings } = await saved();
  expect(settings).toEqual([]);

  await tap("Save 4 days");
  await question(3);
  expect(await saved()).toEqual({
    periods,
    settings: [{ key: "usual-period-length", days: 4 }],
  });
});
