import { screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test, vi } from "vitest";
import { CheckIcon, ClockIcon, DownloadIcon } from "#ui/icons";
import { quotaExceeded } from "../local/test-support/account-stores";
import type { AccountSession } from "../local";
import {
  commitForTest,
  openTestAccount,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import type { Readiness } from "../pwa/offline-readiness.ts";
import { fakeReadiness } from "../test-support/fake-readiness.ts";
import type { OpenedProps } from "./access-state.ts";
import { useHistory } from "./history.ts";
import { Settings } from "./settings.tsx";

const doNothing = () => undefined;
const finish = () => Promise.resolve();

function SettingsScreen({
  account,
  signOut = finish,
  readiness = fakeReadiness("ready"),
}: {
  readonly account: AccountSession;
  readonly readiness?: ReturnType<typeof fakeReadiness>;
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
  const { sexualActivity, usualPeriodLength } = useHistory(account);
  return (
    <Settings
      access={access}
      view={view}
      sexualActivity={sexualActivity}
      usualPeriodLength={usualPeriodLength}
      readiness={readiness}
    />
  );
}

async function renderSettings({
  isOn = false,
  offline = "ready",
}: { readonly isOn?: boolean; readonly offline?: Readiness } = {}) {
  const readiness = fakeReadiness(offline);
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
      <SettingsScreen account={account} readiness={readiness} />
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
  expect(document.activeElement?.textContent).toContain("Usual period length");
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

const offlineUse = () =>
  within(screen.getByRole("region", { name: "This app" }));

test.each([
  {
    offline: "not-yet",
    value: "Not ready yet",
    note: "Keep Bloom open while you’re online to get it ready.",
    icon: <ClockIcon />,
  },
  {
    offline: "preparing",
    value: "Getting ready",
    note: "Keep Bloom open and stay online until this is done.",
    icon: <DownloadIcon />,
  },
  {
    offline: "ready",
    value: "Ready",
    note: "Bloom opens without internet. This is not a backup of your history.",
    icon: <CheckIcon className="size-4.5" strokeWidth="3" />,
  },
  {
    offline: "failed",
    value: "Not ready",
    note: "Something didn’t download. Check your connection, then try again. Tracking still works.",
    icon: <span className="text-xl font-black">!</span>,
  },
] as const)(
  "offline use that is $offline says $value with its own note and icon",
  async ({ offline, value, note, icon }) => {
    const { expectAccessible } = await renderSettings({ offline });
    const row = offlineUse();
    expect(row.getByText("Offline use")).toBeDefined();
    expect(row.getByRole("status").textContent).toBe(value);
    expect(row.getByText(note)).toBeDefined();
    expect(row.queryAllByRole("button")).toHaveLength(
      offline === "failed" ? 1 : 0,
    );
    expect(row.getByText("Offline use").previousElementSibling?.innerHTML).toBe(
      renderToStaticMarkup(icon),
    );
    await expectAccessible();
  },
);

test("Try again returns the row to Getting ready and keeps the keyboard's place", async () => {
  const { user } = await renderSettings({ offline: "failed" });
  await user.click(offlineUse().getByRole("button", { name: "Try again" }));
  expect(offlineUse().getByRole("status").textContent).toBe("Getting ready");
  expect(offlineUse().queryByRole("button")).toBeNull();
  expect(document.activeElement?.textContent).toContain("Offline use");
});
