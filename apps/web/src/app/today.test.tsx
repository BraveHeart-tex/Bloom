import { webRoutes } from "@bloom/contracts/web-routes";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import {
  commitForTest,
  openTestAccount,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { Today } from "./today.tsx";

type Dates = readonly [start: string, end?: string];

async function record(account: AccountSession, [start, end]: Dates) {
  const recorded = await account.recordPeriodStart({ start });
  if (recorded.kind !== "committed") throw new Error(recorded.kind);
  const { id, revision } = recorded.value;
  if (end !== undefined)
    await commitForTest(
      account.setPeriodEnd({ id, expectedRevision: revision, end }),
    );
}

async function renderToday({
  today = "2026-12-19",
  periods = [],
}: { today?: string; periods?: readonly Dates[] } = {}) {
  const { account, close } = await openTestAccount({
    clock: localClock(today, "12:00", "UTC"),
  });
  onTestFinished(close);
  for (const period of periods) await record(account, period);
  const rendered = renderComponent(
    <MemoryRouter>
      <main>
        <Today account={account} />
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { level: 1 });
  return rendered;
}

const headline = (name: string) =>
  screen.findByRole("heading", { level: 1, name });
test("with no history, Today shows a link to Calendar and asks nothing else", async () => {
  const { expectAccessible } = await renderToday();

  expect(await headline("Hi, I’m Bloom")).toBeDefined();
  expect(screen.queryAllByRole("button")).toEqual([]);
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual([webRoutes.calendar]);
  await expectAccessible();
});

test("60 days after a start whose last day is unknown, Today still shows only that start", async () => {
  const { expectAccessible } = await renderToday({
    today: "2026-08-18",
    periods: [["2026-06-19"]],
  });

  await headline("Your period started June 19");
  expect(screen.getByRole("main").textContent.trim()).toBe(
    "Your period started June 19Last day not recorded yet.",
  );
  await expectAccessible();
});

test("the latest start is the one Today shows, whichever was recorded first", async () => {
  await renderToday({
    periods: [["2026-12-10"], ["2026-11-20", "2026-11-24"]],
  });

  expect(await headline("Your period started December 10")).toBeDefined();
});

test("a failed read shows its message, never an empty history", async () => {
  const { account, close } = await openTestAccount();
  onTestFinished(close);
  const { expectAccessible } = renderComponent(
    <Today
      account={{
        ...account,
        observePeriods: (listener) => {
          listener({ kind: "storage-failed", code: "unavailable" });
          return () => undefined;
        },
      }}
    />,
  );

  expect(await headline("Bloom could not open its storage")).toBeDefined();
  expect(
    screen.getAllByRole("button").map(({ textContent }) => textContent),
  ).toEqual(["Reload"]);
  await expectAccessible();
});
