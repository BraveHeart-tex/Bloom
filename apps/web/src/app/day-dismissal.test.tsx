import {
  day as calendarDay,
  localClock,
} from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test, vi } from "vitest";
import type { AccountSession } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  openTestAccount,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { Calendar } from "./calendar.tsx";
import { useHistory } from "./history.ts";
import { Today } from "./today.tsx";

const views = {
  Today: { View: Today, opener: "Flow" },
  Calendar: { View: Calendar, opener: /^Tuesday, December 22, / },
};

interface OpenedTabProps {
  readonly from: keyof typeof views;
  readonly account: AccountSession;
}

function OpenedTab({ from, account }: OpenedTabProps) {
  const { View } = views[from];
  return <View account={account} history={useHistory(account)} />;
}

async function openDay(from: keyof typeof views) {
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
  await recordPeriodForTest(account, ["2026-11-20", "2026-11-24"]);
  const { opener } = views[from];
  const { user } = renderComponent(
    <MemoryRouter>
      <OpenedTab from={from} account={account} />
    </MemoryRouter>,
  );
  const tap = async (name: string | RegExp) =>
    user.click(await screen.findByRole("button", { name }));
  const open = () => tap(opener);
  await open();
  const hold = () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    device.held = promise.then(() => undefined);
    return () => {
      resolve(undefined);
    };
  };
  const dismiss = {
    Done: () => tap("Done"),
    Escape: () => user.keyboard("{Escape}"),
  };
  return { account, device, dismiss, hold, open, tap };
}

const status = (text: string) =>
  screen.findByText(text, { selector: '[role="status"] *' });
const isDayOpen = () =>
  screen.queryByRole("dialog", { name: "Tuesday, Dec 22" }) !== null;

test.each([
  { from: "Today", way: "Done" },
  { from: "Today", way: "Escape" },
  { from: "Calendar", way: "Done" },
  { from: "Calendar", way: "Escape" },
] as const)(
  "from $from, $way closes day detail only when no choice, Retry or Undo is running",
  async ({ from, way }) => {
    const { device, dismiss, hold, tap } = await openDay(from);
    const refusedWhile = async (action: string, outcome: string) => {
      const release = hold();
      await tap(action);
      const detail = screen.getByRole("dialog", { name: "Tuesday, Dec 22" });
      expect(within(detail).getByRole("status").textContent).toBe("");
      await dismiss[way]();
      expect(isDayOpen()).toBe(true);
      release();
      await status(outcome);
      expect(isDayOpen()).toBe(true);
    };

    await tap("Headache");
    await tap("Severe");
    await status("Saved");
    device.failing = true;
    await refusedWhile("Remove Headache", "Not saved");
    device.failing = false;
    await refusedWhile("Retry", "Saved");
    await refusedWhile("Undo", "Undone");

    await dismiss[way]();
    expect(isDayOpen()).toBe(false);
  },
);

test("day detail stays open until the last queued choice is saved", async () => {
  const { dismiss, hold, tap } = await openDay("Calendar");
  const releaseFlow = hold();
  await tap("Light");
  await tap("Headache");
  const releaseHeadache = hold();

  releaseFlow();
  await screen.findByRole("button", { name: "Light", pressed: true });
  await dismiss.Done();
  await dismiss.Escape();
  expect(isDayOpen()).toBe(true);

  releaseHeadache();
  await status("Saved");
  expect(isDayOpen()).toBe(true);
  await dismiss.Done();
  expect(isDayOpen()).toBe(false);
});

test("closing after a failed save discards that choice and keeps the saved one", async () => {
  const { account, device, dismiss, open, tap } = await openDay("Today");
  await tap("Light");
  await status("Saved");
  device.failing = true;
  await tap("Headache");
  await status("Not saved");
  expect(screen.getByRole("alert").textContent).toBe(
    "!Headache wasn’t savedRetry",
  );

  await dismiss.Done();
  expect(isDayOpen()).toBe(false);
  await open();
  await screen.findByRole("button", { name: "Light", pressed: true });
  screen.getByRole("button", { name: "Headache", pressed: false });
  expect(screen.queryByRole("alert")).toBeNull();
  const stored = await account.readObservation(calendarDay("2026-12-22"));
  if (stored.kind !== "read") throw new Error(stored.kind);
  expect(stored.value).toMatchObject({ flow: "light" });
  expect(stored.value).not.toHaveProperty("symptoms");
});

function moveForReal() {
  const reduced = globalThis.matchMedia;
  vi.stubGlobal("matchMedia", (media: string) =>
    Object.assign(reduced(media), { matches: false }),
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
}

function watchInert() {
  const madeInert = new Set<Node>();
  const observer = new MutationObserver((changes) => {
    for (const { target } of changes) madeInert.add(target);
  });
  observer.observe(document.body, {
    subtree: true,
    attributeFilter: ["inert"],
  });
  onTestFinished(() => {
    observer.disconnect();
  });
  return (control: Node) =>
    [...madeInert].some((message) => message.contains(control));
}

test("Retry and Undo act at once, and the message that leaves cannot be used again", async () => {
  moveForReal();
  const { device, hold, tap } = await openDay("Calendar");
  const becameInert = watchInert();
  const act = async (name: string, outcome: string) => {
    const control = await screen.findByRole("button", { name });
    expect(control.closest("[inert]")).toBeNull();
    expect(becameInert(control)).toBe(false);
    const release = hold();
    await tap(name);
    release();
    await status(outcome);
    expect(becameInert(control)).toBe(true);
    expect(control.isConnected && !control.closest("[inert]")).toBe(false);
  };
  await tap("Headache");
  await tap("Severe");
  await status("Saved");
  device.failing = true;
  await tap("Remove Headache");
  await status("Not saved");
  device.failing = false;

  await act("Retry", "Saved");
  await act("Undo", "Undone");
});

test("a Retry that fails while its alert still leaves shows a new alert, which is announced", async () => {
  moveForReal();
  const { device, tap } = await openDay("Calendar");
  device.failing = true;
  await tap("Light");
  await status("Not saved");
  const first = screen.getByRole("alert");
  await tap("Retry");
  await status("Not saved");

  const usable = screen
    .getAllByRole("alert")
    .filter((alert) => !alert.closest("[inert]"));
  expect(usable).toHaveLength(1);
  expect(usable[0]).not.toBe(first);
});
