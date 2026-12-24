import { webRoutes } from "@bloom/contracts/web-routes";
import { screen } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import { openLocalStore } from "../local";
import type { LocalStoreOptions } from "../local";
import {
  freshStorage,
  setControlAccessForTest,
  upgradeControlDatabaseForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { App } from "./app.tsx";

const routes = Object.values(webRoutes);

const destinations = [
  { name: "Today", from: webRoutes.calendar, path: webRoutes.today },
  { name: "Calendar", from: webRoutes.today, path: webRoutes.calendar },
  { name: "Insights", from: webRoutes.today, path: webRoutes.insights },
];

async function grantedStorage() {
  const storage = freshStorage();
  await setControlAccessForTest(storage, "account-a", false);
  return storage;
}

function renderApp(path: string, options: LocalStoreOptions) {
  window.history.replaceState(null, "", path);
  const store = openLocalStore(options);
  const opening = store.openMarkedAccount();
  onTestFinished(async () => {
    const result = await opening;
    if (result.kind === "opened") {
      result.account.close();
    }
    store.close();
  });
  return renderComponent(<App opening={opening} />);
}

async function renderOpened(path: string) {
  const rendered = renderApp(path, { storage: await grantedStorage() });
  await screen.findAllByRole("link");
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
  async ({ name, from, path }) => {
    const { user } = await renderOpened(from);

    await user.click(screen.getByRole("link", { name }));

    expect(await heading(name)).toBeDefined();
    expect(currentLinks()).toEqual([name]);
    expect(window.location.pathname).toBe(path);
  },
);

test.each(destinations)(
  "the keyboard reaches $name by Tab and opens it with Enter",
  async ({ name, from }) => {
    const { user } = await renderOpened(from);
    const link = screen.getByRole("link", { name });

    const stops = screen.getAllByRole("link").length;
    for (let stop = 0; stop < stops; stop += 1) {
      if (document.activeElement === link) break;
      await user.tab();
    }
    expect(document.activeElement).toBe(link);
    await user.keyboard("{Enter}");

    expect(await heading(name)).toBeDefined();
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
  expect(await heading("Today")).toBeDefined();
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
])("logging opens from Today and $way returns to Today", async ({ goBack }) => {
  const rendered = await renderOpened(webRoutes.today);

  await rendered.user.click(screen.getByRole("link", { name: "Log" }));
  expect(await heading("Log")).toBeDefined();
  expect(window.location.pathname).toBe(webRoutes.log);

  await goBack(rendered);
  expect(await heading("Today")).toBeDefined();
  expect(window.location.pathname).toBe(webRoutes.today);
});

test("Back returns to Today when logging is the first page opened", async () => {
  const { user } = await renderOpened(webRoutes.log);

  await user.click(screen.getByRole("button", { name: "Back" }));

  expect(await heading("Today")).toBeDefined();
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

    expect(await heading("Sign in")).toBeDefined();
    expect(screen.queryByRole("navigation")).toBeNull();
    const databases = await storage.indexedDB.databases();
    expect(databases.map(({ name }) => name)).toEqual(["bloom-control"]);
    await expectAccessible();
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
    expect(screen.queryByRole("heading", { name: "Sign in" })).toBeNull();
    await expectAccessible();
  },
);
