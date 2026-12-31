import { webRoutes } from "@bloom/contracts/web-routes";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { act, cleanup, screen, within } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";
import { apiClient } from "../api/client";
import { openLocalStore } from "../local";
import type { LocalStoreOptions } from "../local";
import {
  commitForTest,
  freshStorage,
  openTestAccount,
  setControlAccessForTest,
  upgradeControlDatabaseForTest,
} from "../local/test-support/fake-indexeddb";
import { fakeReadiness } from "../test-support/fake-readiness.ts";
import { renderComponent } from "../test-support/render-component.ts";
import { accessState } from "./access-state.ts";
import { App } from "./app.tsx";
import { takeSignInFailure } from "./sign-in-failure.ts";

const routes = Object.values(webRoutes);

const emptyToday = "Hi, I’m Bloom";

const destinations = [
  {
    name: "Today",
    title: emptyToday,
    from: webRoutes.calendar,
    path: webRoutes.today,
  },
  {
    name: "Calendar",
    title: "December 2026",
    from: webRoutes.today,
    path: webRoutes.calendar,
  },
  {
    name: "Insights",
    title: "Insights",
    from: webRoutes.today,
    path: webRoutes.insights,
  },
];

async function grantedStorage() {
  const storage = freshStorage();
  await setControlAccessForTest(storage, "account-a", false);
  const { account, close } = await openTestAccount({
    storage,
    accountId: "account-a",
  });
  await commitForTest(account.closeOnboarding());
  close();
  return storage;
}

function renderLaunch(
  path: string,
  storeOptions: LocalStoreOptions,
  historyState: unknown = null,
) {
  window.history.replaceState(historyState, "", path);
  const device = {
    online: true,
    status: "signed-out",
    whileAsked: () => Promise.resolve(),
  };
  const openedPages: string[] = [];
  const requests: string[] = [];
  const leaving = Promise.withResolvers<string>();
  const serverSignOut = Promise.withResolvers<undefined>();
  const access = accessState({
    storeOptions: {
      clock: localClock("2026-12-19", "12:00", "UTC"),
      ...storeOptions,
    },
    api: apiClient(async (path) => {
      requests.push(path);
      if (path === "/api/session/sign-out") {
        serverSignOut.resolve(undefined);
        return Response.json({ state: "signed-out" });
      }
      await device.whileAsked();
      return Response.json({
        state: device.status,
        accountId: "account-a",
        email: "a@example.test",
      });
    }),
    openPage: (page) => {
      openedPages.push(page);
      leaving.resolve(page);
    },
    isOnline: () => device.online,
    signInFailure: takeSignInFailure(),
  });
  onTestFinished(access.close);
  return {
    ...renderComponent(
      <App access={access} readiness={fakeReadiness("ready")} />,
    ),
    access,
    device,
    openedPages,
    requests,
    leaving: leaving.promise,
    serverSignOut: serverSignOut.promise,
  };
}

function renderApp(...launch: Parameters<typeof renderLaunch>) {
  const rendered = renderLaunch(...launch);
  const opened = rendered.access.open();
  onTestFinished(async () => {
    await opened;
  });
  return rendered;
}

async function renderOpened(path: string, historyState?: unknown) {
  const rendered = renderApp(
    path,
    { storage: await grantedStorage() },
    historyState,
  );
  await screen.findByRole("heading", {
    level: 1,
    ...(path === webRoutes.today ? { name: emptyToday } : {}),
  });
  return rendered;
}

const heading = (name: string) =>
  screen.findByRole("heading", { level: 1, name });

const currentLinks = () =>
  screen
    .queryAllByRole("link", { current: "page" })
    .map(({ textContent }) => textContent);

test.each(destinations)(
  "a click opens $name and marks it current",
  async ({ name, title, from, path }) => {
    const { user } = await renderOpened(from);

    await user.click(screen.getByRole("link", { name }));

    expect(await heading(title)).toBeDefined();
    expect(currentLinks()).toEqual([name]);
    expect(window.location.pathname).toBe(path);
  },
);

test.each(destinations)(
  "the keyboard reaches $name by Tab and opens it with Enter",
  async ({ name, title, from }) => {
    const { user } = await renderOpened(from);
    const link = screen.getByRole("link", { name });

    const stops = document.querySelectorAll("a, button").length;
    for (let stop = 0; stop < stops; stop += 1) {
      if (document.activeElement === link) break;
      await user.tab();
    }
    expect(document.activeElement).toBe(link);
    await user.keyboard("{Enter}");

    expect(await heading(title)).toBeDefined();
    expect(currentLinks()).toEqual([name]);
  },
);

test("Settings opens from Today and its back link returns there", async () => {
  const { user } = await renderOpened(webRoutes.today);

  await user.click(screen.getByRole("link", { name: "Settings" }));
  expect(await heading("Settings")).toBeDefined();
  expect(window.location.pathname).toBe(webRoutes.settings);
  expect(screen.queryByRole("navigation")).toBeNull();

  await user.click(screen.getByRole("link", { name: "Today" }));
  expect(await heading(emptyToday)).toBeDefined();
  expect(window.location.pathname).toBe(webRoutes.today);
});

test.each(routes.filter((path) => path !== webRoutes.today))(
  "%s shows no Settings button",
  async (path) => {
    await renderOpened(path);

    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
  },
);

test.each([
  {
    way: "the Back button",
    goBack: ({ user }: ReturnType<typeof renderComponent>) =>
      user.click(screen.getByRole("button", { name: "Back" })),
  },
  {
    way: "browser history",
    goBack: () => {
      window.history.back();
    },
  },
])(
  "logging opened from Today and reloaded returns to Today with $way",
  async ({ goBack }) => {
    window.history.replaceState(null, "", webRoutes.today);
    window.history.pushState({ idx: 1, key: "log" }, "", webRoutes.log);
    const rendered = await renderOpened(webRoutes.log, { idx: 1, key: "log" });
    expect(await heading("Log")).toBeDefined();

    await goBack(rendered);

    expect(await heading(emptyToday)).toBeDefined();
    expect(window.location.pathname).toBe(webRoutes.today);
  },
);

test("the date on Today is the device's date again when Bloom is reopened another day", async () => {
  const device = { clock: localClock("2026-12-19", "12:00", "UTC") };
  renderApp(webRoutes.today, {
    storage: await grantedStorage(),
    clock: {
      epochMilliseconds: () => device.clock.epochMilliseconds(),
      timeZone: () => "UTC",
    },
  });
  expect(await screen.findByText("Saturday, December 19")).toBeDefined();

  device.clock = localClock("2026-12-20", "08:00", "UTC");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });

  expect(screen.getByText("Sunday, December 20")).toBeDefined();
});

test("Back returns to Today when logging is the first page opened", async () => {
  const { user } = await renderOpened(webRoutes.log);

  await user.click(screen.getByRole("button", { name: "Back" }));

  expect(await heading(emptyToday)).toBeDefined();
  expect(window.location.pathname).toBe(webRoutes.today);
});

test.each(routes)("%s passes the axe check", async (path) => {
  const { expectAccessible } = await renderOpened(path);

  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  await expectAccessible();
});

test.each(routes)(
  "%s shows the sign-in screen and opens no account database without a marker",
  async (path) => {
    const storage = freshStorage();
    const { expectAccessible } = renderApp(path, { storage });

    expect(await heading("Welcome to Bloom")).toBeDefined();
    expect(screen.queryByRole("navigation")).toBeNull();
    const databases = await storage.indexedDB.databases();
    expect(databases.map(({ name }) => name)).toEqual(["bloom-control"]);
    await expectAccessible();
  },
);

function renderOpening(path: string, storage = freshStorage()) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  return renderLaunch(path, { storage });
}

const pass = (milliseconds: number) => {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
};

const visibleWords = () =>
  screen.queryByText("Opening Bloom", { ignore: ".sr-only" });

test.each(routes)(
  "a launch on %s shows its words after 1 second and has one status throughout",
  async (path) => {
    const { expectAccessible } = renderOpening(path);
    const status = screen.getByRole("status");
    const observer = new MutationObserver(vi.fn());
    onTestFinished(() => {
      observer.disconnect();
    });
    observer.observe(status, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    expect(status.textContent).toBe("Opening Bloom");

    pass(999);
    expect(visibleWords()).toBeNull();

    pass(1);
    expect(visibleWords()?.closest("[aria-hidden=true]")).not.toBeNull();
    expect(screen.getAllByRole("status")).toEqual([status]);
    expect(observer.takeRecords()).toEqual([]);
    vi.useRealTimers();
    await expectAccessible();
  },
);

test.each(routes)("only a launch on Today opens on blush: %s", (path) => {
  renderOpening(path);

  const isToday = path === webRoutes.today;
  expect(document.querySelector(".bg-blush") !== null).toBe(isToday);
});

test.each([
  {
    outcome: "Sign in",
    title: "Welcome to Bloom",
    storage: () => Promise.resolve(freshStorage()),
  },
  {
    outcome: "access removed",
    title: "Your access has ended",
    storage: async () => {
      const storage = await grantedStorage();
      const { access, device } = renderApp(webRoutes.today, { storage });
      await heading(emptyToday);
      device.status = "revoked";
      await access.refresh();
      cleanup();
      return storage;
    },
  },
  {
    outcome: "an open failure",
    title: "Reload Bloom",
    storage: async () => {
      const storage = await grantedStorage();
      await upgradeControlDatabaseForTest(storage, {});
      return storage;
    },
  },
])(
  "$outcome replaces the opening screen within the first second",
  async ({ title, storage }) => {
    const { access } = renderOpening(webRoutes.today, await storage());
    expect(screen.getByRole("status")).toBeDefined();

    await act(access.open);

    expect(
      screen.getByRole("heading", { level: 1, name: title }),
    ).toBeDefined();
    expect(screen.queryByText("Opening Bloom")).toBeNull();
  },
);

test.each<{
  failure: string;
  title: string;
  options: () => Promise<LocalStoreOptions>;
}>([
  {
    failure: "reload",
    title: "Reload Bloom",
    options: async () => {
      const storage = await grantedStorage();
      await upgradeControlDatabaseForTest(storage, {});
      return { storage };
    },
  },
  {
    failure: "migration",
    title: "Bloom could not update your data",
    options: async () => {
      const storage = await grantedStorage();
      const store = openLocalStore({ storage });
      const opened = await store.openMarkedAccount();
      if (opened.kind === "opened") opened.account.close();
      store.close();
      return {
        storage,
        migrations: [
          {
            version: 2,
            stores: { meta: "key" },
            upgrade: () => Promise.reject(new Error("injected failure")),
          },
        ],
      };
    },
  },
  {
    failure: "storage",
    title: "Bloom could not open its storage",
    options: async () => {
      const storage = await grantedStorage();
      storage.indexedDB.open = () => {
        throw new DOMException("refused by the test", "UnknownError");
      };
      return { storage };
    },
  },
])(
  "a $failure failure shows its message, never the sign-in screen",
  async ({ title, options }) => {
    const { expectAccessible } = renderApp(webRoutes.today, await options());

    expect(await heading(title)).toBeDefined();
    expect(screen.getByRole("button", { name: "Reload" })).toBeDefined();
    expect(
      screen.queryByRole("heading", { name: "Welcome to Bloom" }),
    ).toBeNull();
    await expectAccessible();
  },
);

const continueWithGoogle = () =>
  screen.findByRole("button", { name: "Continue with Google" });

test.each([
  {
    way: "a tap",
    act: async ({ user }: ReturnType<typeof renderComponent>) => {
      await user.click(await continueWithGoogle());
    },
  },
  {
    way: "the keyboard",
    act: async ({ user }: ReturnType<typeof renderComponent>) => {
      await continueWithGoogle();
      await user.tab();
      await user.keyboard("{Enter}");
    },
  },
])("the one action on Sign in opens Google by $way", async ({ act }) => {
  const rendered = renderApp(webRoutes.today, { storage: freshStorage() });

  await act(rendered);

  expect(await rendered.leaving).toBe("/api/auth/start");
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.queryByRole("alert")).toBeNull();
});

test.each([
  {
    problem: "refused",
    path: "/?sign-in=refused",
    title: "This Google account can’t use Bloom",
    text: "This Google account can’t use Bloom",
  },
  {
    problem: "failed",
    path: "/?sign-in=failed",
    title: "Sign-in didn’t finish",
    text: "Sign-in didn’t finishTry again.",
  },
  {
    problem: "offline",
    path: "/",
    title: "You need internet to sign in",
    text: "You need internet to sign in",
  },
])(
  "a sign-in that is $problem announces its message and can be tried again",
  async ({ problem, path, title, text }) => {
    const rendered = renderApp(path, { storage: freshStorage() });
    const { user, device, openedPages, expectAccessible } = rendered;
    if (problem === "offline") {
      device.online = false;
      await user.click(await continueWithGoogle());
    }

    expect(await heading(title)).toBeDefined();
    expect(screen.getByRole("alert").textContent).toBe(text);
    expect(window.location.search).toBe("");
    expect(openedPages).toEqual([]);
    await expectAccessible();

    device.online = true;
    await user.click(await continueWithGoogle());
    expect(await rendered.leaving).toBe("/api/auth/start");
  },
);

test("a second offline try announces its message again and keeps focus on the action", async () => {
  const { user, device } = renderApp(webRoutes.today, {
    storage: freshStorage(),
  });
  device.online = false;
  await user.click(await continueWithGoogle());
  const first = await screen.findByRole("alert");
  const inserted = Promise.withResolvers<undefined>();
  const observer = new MutationObserver(() => {
    inserted.resolve(undefined);
  });
  onTestFinished(() => {
    observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  await user.click(await continueWithGoogle());
  await inserted.promise;

  expect(screen.getByRole("alert")).not.toBe(first);
  expect(screen.getByRole("alert").textContent).toBe(first.textContent);
  expect(document.activeElement).toBe(await continueWithGoogle());
});

test("Access removed replaces the history on a revoked status, stays after a restart and offers sign-in", async () => {
  const storage = await grantedStorage();
  const { access, device } = renderApp(webRoutes.today, { storage });
  expect(await heading(emptyToday)).toBeDefined();
  device.status = "revoked";

  await access.refresh();

  expect(await heading("Your access has ended")).toBeDefined();
  expect(screen.queryByRole("navigation")).toBeNull();

  cleanup();
  const restarted = renderApp(webRoutes.today, { storage });
  expect(await heading("Your access has ended")).toBeDefined();
  expect(
    screen.getByText("Your history is still on this device."),
  ).toBeDefined();
  await restarted.expectAccessible();
  await restarted.user.click(await continueWithGoogle());
  expect(await restarted.leaving).toBe("/api/auth/start");
});

test("a revoked status that cannot be saved closes the history and asks to reload", async () => {
  const storage = await grantedStorage();
  const { access, device } = renderApp(webRoutes.today, { storage });
  expect(await heading(emptyToday)).toBeDefined();
  device.status = "revoked";
  device.whileAsked = () => upgradeControlDatabaseForTest(storage, {});

  await access.refresh();

  expect(await heading("Reload Bloom")).toBeDefined();
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("access that ends in another tab replaces the history with Sign in", async () => {
  const storage = await grantedStorage();
  const { user } = renderApp(webRoutes.calendar, { storage });
  expect(await heading("December 2026")).toBeDefined();
  await user.click(await button("Saturday, December 5"));
  await user.click(await button("Saturday, December 5"));
  await user.click(await button("Headache"));
  await user.click(await button("Severe"));
  await screen.findByText("Saved");
  await user.click(await button("Remove Headache"));
  await button("Undo");
  const otherTab = openLocalStore({ storage });
  onTestFinished(otherTab.close);

  await otherTab.signOut("account-a");

  expect(await heading("Welcome to Bloom")).toBeDefined();
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.queryByRole("heading", { name: "December 2026" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

const button = (name: string | RegExp) => screen.findByRole("button", { name });

async function renderExpired(path: string) {
  const rendered = await renderOpened(path);
  await rendered.access.refresh();
  rendered.requests.length = 0;
  return rendered;
}

test("online, Sign out ends access in one tap and shows Sign in", async () => {
  const { user, requests, serverSignOut } = await renderOpened(
    webRoutes.settings,
  );

  await user.click(await button("Sign out"));

  expect(await heading("Welcome to Bloom")).toBeDefined();
  expect(screen.queryByRole("dialog")).toBeNull();
  await serverSignOut;
  expect(requests).toEqual(["/api/session/sign-out"]);
});

test("offline, Sign out asks first: Cancel changes nothing and returns focus, Sign out ends access", async () => {
  const { user, device, requests, expectAccessible } = await renderOpened(
    webRoutes.settings,
  );
  device.online = false;
  await user.click(await button("Sign out"));

  const dialog = await screen.findByRole("dialog", {
    name: "Sign out?",
    description:
      "Your history stays on this device. You need internet to sign in again.",
  });
  await expectAccessible();
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

  const row = await button("Sign out");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(row);
  expect(await heading("Settings")).toBeDefined();
  expect(requests).toEqual([]);

  await user.click(row);
  await user.click(
    within(await screen.findByRole("dialog")).getByRole("button", {
      name: "Sign out",
    }),
  );
  expect(await heading("Welcome to Bloom")).toBeDefined();
});

test("a sign-out that cannot be saved closes the history and asks to reload", async () => {
  const storage = await grantedStorage();
  const { user } = renderApp(webRoutes.settings, { storage });
  const signOut = await button("Sign out");
  await upgradeControlDatabaseForTest(storage, {});

  await user.click(signOut);

  expect(await heading("Reload Bloom")).toBeDefined();
});

test.each([
  { session: "expired", status: "signed-out", rows: 1 },
  { session: "valid", status: "signed-in", rows: 0 },
  { session: "unknown", status: "unreachable", rows: 0 },
])(
  "Settings shows $rows Sign in again rows while the session is $session",
  async ({ status, rows }) => {
    const { access, device, expectAccessible } = await renderExpired(
      webRoutes.settings,
    );
    device.status = status;

    await act(access.refresh);

    expect(
      screen.queryAllByRole("button", {
        name: "Sign in again Session ended. Tracking still works.",
      }),
    ).toHaveLength(rows);
    expect(await button("Sign out")).toBeDefined();
    await expectAccessible();
  },
);

test.each([
  {
    problem: "refused",
    text: "This Google account can’t use BloomYour history is still here.",
    control: "Close",
    settled: () => Promise.resolve(""),
    alertsAfter: 0,
    pages: [],
  },
  {
    problem: "failed",
    text: "Sign-in didn’t finishYour history is still here.",
    control: "Try again",
    settled: ({ leaving }: ReturnType<typeof renderApp>) => leaving,
    alertsAfter: 1,
    pages: ["/api/auth/start"],
  },
])(
  "a Sign in again that is $problem keeps the history open, announces it and offers $control",
  async ({ problem, text, control, settled, alertsAfter, pages }) => {
    const rendered = await renderExpired(`/?sign-in=${problem}`);

    expect(await heading(emptyToday)).toBeDefined();
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(text);
    expect(within(alert).getAllByRole("button")).toHaveLength(1);
    expect(window.location.search).toBe("");
    await rendered.expectAccessible();

    await rendered.user.click(await button(control));
    await settled(rendered);
    expect(screen.queryAllByRole("alert")).toHaveLength(alertsAfter);
    expect(rendered.openedPages).toEqual(pages);
    expect(await heading(emptyToday)).toBeDefined();
  },
);

test("offline, Sign in again keeps Settings open, announces the reason and starts no sign-in", async () => {
  const { user, device, requests, openedPages, expectAccessible } =
    await renderExpired(webRoutes.settings);
  device.online = false;

  await user.click(await button(/^Sign in again/));

  expect((await screen.findByRole("alert")).textContent).toBe(
    "You need internet to sign in",
  );
  expect(await heading("Settings")).toBeDefined();
  expect(requests).toEqual([]);
  expect(openedPages).toEqual([]);
  await expectAccessible();

  await user.click(await button("Close"));
  expect(screen.queryByRole("alert")).toBeNull();
});
