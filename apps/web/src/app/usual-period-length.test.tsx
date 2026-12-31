import { fireEvent, screen } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { useHistory } from "./history.ts";
import { UsualPeriodLength } from "./usual-period-length.tsx";

function LengthSetting({ account }: { readonly account: AccountSession }) {
  const { usualPeriodLength } = useHistory(account);
  return usualPeriodLength.kind === "read" ? (
    <UsualPeriodLength account={account} days={usualPeriodLength.value.days} />
  ) : null;
}

async function openSheet({ days }: { readonly days?: number } = {}) {
  const device = { failing: false };
  const { account, close } = await openTestAccount({
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  if (days !== undefined)
    await commitForTest(account.setUsualPeriodLength({ days }));
  const rendered = renderComponent(<LengthSetting account={account} />);
  await rendered.user.click(
    await row(days === undefined ? "Not set" : `${String(days)} days`),
  );
  await screen.findByRole("dialog", { name: "Usual period length" });
  return { ...rendered, device };
}

const row = (value: string) =>
  screen.findByRole("button", { name: `Usual period length ${value}` });
const button = (name: string) => screen.getByRole("button", { name });
const wheel = () => screen.getByRole("slider", { name: "Usual period length" });
const chosen = () => wheel().getAttribute("aria-valuetext");
const choose = (days: number) => {
  wheel().scrollTop = (days - 1) * 44;
  fireEvent.scroll(wheel());
};

test("with nothing set the wheel starts on 5, Cancel saves nothing and Save saves the chosen number", async () => {
  const { user, expectAccessible } = await openSheet();
  expect(chosen()).toBe("5 days");
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  await expectAccessible();
  choose(9);
  expect(chosen()).toBe("9 days");
  await user.click(button("Cancel"));

  await user.click(await row("Not set"));
  expect(chosen()).toBe("5 days");
  await user.click(button("Save"));
  expect(await row("5 days")).toBeDefined();
  await screen.findByText("5 days", { selector: "button:focus *" });
});

test("the keyboard moves the wheel, up to a larger number, and stops at 1 and 14", async () => {
  const { user } = await openSheet({ days: 5 });
  wheel().focus();
  await user.keyboard("{ArrowUp}{ArrowUp}{ArrowDown}");
  expect(chosen()).toBe("6 days");
  await user.keyboard("{End}{ArrowUp}");
  expect(chosen()).toBe("14 days");
  await user.keyboard("{Home}{ArrowDown}");
  expect(chosen()).toBe("1 day");
});

test("Clear is offered while a length is set and returns it to not set", async () => {
  const { user, expectAccessible } = await openSheet({ days: 7 });
  expect(chosen()).toBe("7 days");
  await expectAccessible();
  await user.click(button("Clear"));
  expect(await row("Not set")).toBeDefined();
});

test.each([
  { days: 5, still: "5 days" },
  { days: undefined, still: "not set" },
])(
  "a failed save says the length is still $still, keeps the chosen number and offers Retry",
  async ({ days, still }) => {
    const { user, device, expectAccessible } = await openSheet(
      days === undefined ? {} : { days },
    );
    device.failing = true;
    choose(6);
    await user.click(button("Save"));
    const detail = `Your usual period length is still ${still}. Try again.`;
    expect((await screen.findByRole("alert")).textContent).toBe(
      `!Not saved${detail}`,
    );
    expect(chosen()).toBe("6 days");
    await expectAccessible();

    choose(8);
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(button("Save"));
    await screen.findByRole("alert");
    device.failing = false;
    await user.click(button("Retry"));
    expect(await row("8 days")).toBeDefined();
  },
);

test("a failed Clear says the length is still set, and Retry clears it", async () => {
  const { user, device } = await openSheet({ days: 5 });
  device.failing = true;
  await user.click(button("Clear"));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "!Not savedYour usual period length is still 5 days. Try again.",
  );
  device.failing = false;
  await user.click(button("Retry"));
  expect(await row("Not set")).toBeDefined();
});
