import { fireEvent, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { SettingsScreen } from "../test-support/settings-screen.tsx";

const threeCycles = ["2026-01-01", "2026-01-31", "2026-03-03", "2026-04-04"];
const average = "Your recorded cycles average 31 days";

async function renderSettings({
  days,
  starts = [],
}: { readonly days?: number; readonly starts?: readonly string[] } = {}) {
  const device = { failing: false };
  const { account, close } = await openTestAccount({
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  for (const start of starts)
    await commitForTest(account.recordPeriodStart({ start }));
  if (days !== undefined) await commitForTest(account.setCycleLength({ days }));
  const rendered = renderComponent(
    <MemoryRouter>
      <SettingsScreen account={account} />
    </MemoryRouter>,
  );
  const setting = await row(
    days === undefined ? "Not set" : `${String(days)} days`,
  );
  const openSheet = async () => {
    await rendered.user.click(setting);
    await screen.findByRole("dialog", { name: "Cycle length" });
  };
  return { ...rendered, device, openSheet };
}

const row = (value: string) =>
  screen.findByRole("button", { name: `Cycle length ${value}` });
const button = (name: string) => screen.getByRole("button", { name });
const wheel = () => screen.getByRole("slider", { name: "Cycle length" });
const chosen = () => wheel().getAttribute("aria-valuetext");
const choose = (days: number) => {
  wheel().scrollTop = (days - 15) * 44;
  fireEvent.scroll(wheel());
};

test("with nothing set the wheel starts on 28, not the average, and nothing is saved until Save", async () => {
  const { user, openSheet, expectAccessible } = await renderSettings({
    starts: threeCycles,
  });
  expect(screen.queryByText(average)).toBeNull();
  await openSheet();
  expect(chosen()).toBe("28 days");
  expect(screen.getByText(average)).toBeDefined();
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  await expectAccessible();
  choose(40);
  await user.click(button("Cancel"));

  await user.click(await row("Not set"));
  expect(chosen()).toBe("28 days");
  await user.click(button("Save"));
  expect(await row("28 days")).toBeDefined();
  expect(await screen.findByText(average)).toBeDefined();
});

test("while a length is set the average stands below the row, until Clear", async () => {
  const { user, openSheet } = await renderSettings({
    days: 45,
    starts: threeCycles,
  });
  expect(screen.getByText(average)).toBeDefined();
  await openSheet();
  expect(chosen()).toBe("45 days");
  await user.click(button("Clear"));
  expect(await row("Not set")).toBeDefined();
  expect(screen.queryByText(average)).toBeNull();
});

test("with 2 recorded cycles no average shows below the row or in the sheet", async () => {
  const { openSheet } = await renderSettings({
    days: 28,
    starts: threeCycles.slice(1),
  });
  expect(screen.queryByText(/average/)).toBeNull();
  await openSheet();
  expect(screen.queryByText(/average/)).toBeNull();
});

test.each([
  { days: 28, still: "28 days" },
  { days: undefined, still: "not set" },
])(
  "a failed save says the length is still $still, keeps the chosen number and offers Retry",
  async ({ days, still }) => {
    const { user, device, openSheet } = await renderSettings(
      days === undefined ? {} : { days },
    );
    await openSheet();
    device.failing = true;
    choose(30);
    await user.click(button("Save"));
    expect((await screen.findByRole("alert")).textContent).toBe(
      `!Not savedYour cycle length is still ${still}. Try again.`,
    );
    expect(chosen()).toBe("30 days");
    device.failing = false;
    await user.click(button("Retry"));
    expect(await row("30 days")).toBeDefined();
  },
);

test("a failed Clear says the length is still set, and Retry clears it", async () => {
  const { user, device, openSheet } = await renderSettings({ days: 28 });
  await openSheet();
  device.failing = true;
  await user.click(button("Clear"));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "!Not savedYour cycle length is still 28 days. Try again.",
  );
  device.failing = false;
  await user.click(button("Retry"));
  expect(await row("Not set")).toBeDefined();
});
