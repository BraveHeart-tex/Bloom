import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test, vi } from "vitest";
import { quotaExceeded } from "../local/test-support/account-stores";
import type { AccountSession } from "../local";
import {
  commitForTest,
  openTestAccount,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import type { OpenedProps } from "./access-state.ts";
import { useHistory } from "./history.ts";
import { Settings } from "./settings.tsx";

const doNothing = () => undefined;
const finish = () => Promise.resolve();

function SettingsScreen({
  account,
  signOut = finish,
}: {
  readonly account: AccountSession;
  readonly signOut?: OpenedProps["access"]["signOut"];
}) {
  const view: OpenedProps["view"] = {
    kind: "opened",
    account,
    session: "valid",
    problem: undefined,
    attempt: 0,
  };
  const access: OpenedProps["access"] = {
    view: () => view,
    subscribe: () => doNothing,
    open: finish,
    refresh: finish,
    startSignIn: finish,
    dismissProblem: doNothing,
    signOut,
    isOnline: () => true,
    close: doNothing,
  };
  const { sexualActivity } = useHistory(account);
  return (
    <Settings access={access} view={view} sexualActivity={sexualActivity} />
  );
}

async function renderSettings({ isOn = false } = {}) {
  const device = { failing: false };
  const { account, close } = await openTestAccount({
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  if (isOn)
    await commitForTest(account.setSexualActivityVisibility({ enabled: true }));
  const rendered = renderComponent(
    <MemoryRouter>
      <SettingsScreen account={account} />
    </MemoryRouter>,
  );
  await toggle(isOn);
  return { ...rendered, device };
}

const toggle = (checked: boolean) =>
  screen.findByRole("switch", { name: "Log sexual activity", checked });

const offNote =
  "Turn this on to log encounters in a day. Any saved entries are kept while it’s off.";
const onNote = "Turning this off hides the section. Saved entries are kept.";

test("Log sexual activity is off by default, and the line below says entries are kept, off and on", async () => {
  const { user, expectAccessible } = await renderSettings();

  expect(
    screen.getByRole("switch", { checked: false, description: offNote }),
  ).toBeDefined();
  await expectAccessible();

  await user.tab();
  await user.tab();
  expect(document.activeElement).toBe(screen.getByRole("switch"));
  await user.keyboard(" ");
  await toggle(true);
  expect(
    screen.getByRole("switch", { checked: true, description: onNote }),
  ).toBeDefined();
  expect(screen.queryByText(offNote)).toBeNull();
  await expectAccessible();

  await user.click(screen.getByText("Log sexual activity"));
  await toggle(false);
});

test.each([
  { change: "off", isOn: true, detail: "Sexual activity is still on." },
  { change: "on", isOn: false, detail: "Sexual activity is still off." },
])(
  "a failed turning $change leaves the switch as it was, and Retry changes it",
  async ({ isOn, detail }) => {
    const { user, device, expectAccessible } = await renderSettings({ isOn });
    const retry = () => screen.getByRole("button", { name: "Retry" });
    device.failing = true;

    await user.click(await toggle(isOn));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(`!Not saved${detail}Retry`);
    await toggle(isOn);
    await expectAccessible();

    await user.click(retry());
    expect((await screen.findByRole("alert")).textContent).toContain(detail);

    device.failing = false;
    await user.click(retry());
    expect(document.activeElement).toBe(await toggle(!isOn));
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

test("a failed read of the setting says how to try again in place of the switch, and Sign out still works", async () => {
  const { account, close } = await openTestAccount();
  onTestFinished(close);
  const signOut = vi.fn(finish);
  const failing: AccountSession = {
    ...account,
    observeSexualActivityVisibility: (listener) => {
      listener({ kind: "storage-failed", code: "unavailable" });
      return doNothing;
    },
  };
  const { user, expectAccessible } = renderComponent(
    <MemoryRouter>
      <SettingsScreen account={failing} signOut={signOut} />
    </MemoryRouter>,
  );

  const group = within(
    await screen.findByRole("region", { name: "Sexual activity" }),
  );
  expect(group.getByRole("alert").textContent).toBe(
    "Reload to try again. If this keeps happening, check that this device has free space.",
  );
  expect(group.getByRole("button", { name: "Reload" })).toBeDefined();
  expect(screen.queryByRole("switch")).toBeNull();
  await expectAccessible();

  await user.click(screen.getByRole("button", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});
