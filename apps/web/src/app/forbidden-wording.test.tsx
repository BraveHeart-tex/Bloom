import type { UnavailableReason } from "@bloom/domain";
import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import {
  availablePolicies,
  expectedPeriodPolicies,
  unavailablePolicies,
} from "@bloom/domain/test-support/prediction-policies";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import {
  forbiddenWording,
  renderedTexts,
} from "../test-support/forbidden-wording.ts";
import { readPeriods, readSymptoms } from "../test-support/insights-history.ts";
import { renderComponent } from "../test-support/render-component.ts";
import { Calendar } from "./calendar.tsx";
import { noEstimateReason } from "./estimate-copy.ts";
import { useHistory } from "./history.ts";
import { Insights } from "./insights.tsx";
import { Today } from "./today.tsx";

const reasons = Object.keys({
  "output-not-enabled": true,
  "insufficient-history": true,
  "incomplete-history": true,
  "awaiting-period-after-contraception": true,
  "unsupported-cycle-length": true,
  "period-late": true,
} satisfies Record<UnavailableReason, true>) as UnavailableReason[];

const templates = import.meta.glob<string>(
  ["./**/*.{ts,tsx}", "../ui/**/*.{ts,tsx}", "!./**/*.test.{ts,tsx}"],
  { query: "?raw", import: "default", eager: true },
);

const shortCycle = { kind: "set-cycle-length", cycleLength: 21 } as const;

const openAccount = async (
  policies = availablePolicies,
  probes: NonNullable<Parameters<typeof openTestAccount>[0]>["probes"] = {},
) => {
  const { account, close } = await openTestAccount({ policies, probes });
  onTestFinished(close);
  await commitForTest(account.closeOnboarding());
  await recordPeriodForTest(account, ["2026-08-03", "2026-08-07"]);
  return account;
};

function TodayTab({ account }: { readonly account: AccountSession }) {
  return <Today account={account} history={useHistory(account)} />;
}

function CalendarTab({ account }: { readonly account: AccountSession }) {
  return <Calendar account={account} history={useHistory(account)} />;
}

const renderToday = (account: AccountSession) =>
  renderComponent(
    <MemoryRouter>
      <TodayTab account={account} />
    </MemoryRouter>,
  );

test.each([
  ["These are your safe days", "safe days"],
  ["99% effective", "effectiveness"],
  ["A low chance of pregnancy", "probability"],
  ["Ovulation confirmed on July 4", "confirmed ovulation"],
  ["In your luteal phase you may feel tired", "phase to feeling"],
])("a seeded %j on a screen fails as %s", (phrase, rule) => {
  renderComponent(
    <p>
      {phrase.slice(0, 9)}
      <b>{phrase.slice(9)}</b>
    </p>,
  );
  expect(forbiddenWording(renderedTexts(document.body))).toContain(
    `${rule}: ${phrase}`,
  );
});

test.each(reasons)("Today with %s has no forbidden wording", async (reason) => {
  renderToday(await openAccount(unavailablePolicies(reason)));
  await screen.findByRole("button", { name: "Record period" });
  const texts = renderedTexts(document.body);
  expect(texts).toContain("Record period");
  expect(forbiddenWording(texts)).toEqual([]);
});

const recordedCycles = (
  cycles: Record<"count" | "shortest" | "longest", number>,
) => ({
  kind: "recorded-cycles" as const,
  cycleLength: 29,
  mean: 29,
  ...cycles,
});

test.each<Parameters<typeof expectedPeriodPolicies>[1]>([
  { kind: "starting-cycle", cycleLength: 28 },
  { kind: "set-cycle-length", cycleLength: 28 },
  recordedCycles({ count: 1, shortest: 29, longest: 29 }),
  recordedCycles({ count: 5, shortest: 27, longest: 33 }),
  recordedCycles({ count: 5, shortest: 24, longest: 34 }),
])(
  "Today with an estimate from $kind $count $longest and its explanation have no forbidden wording",
  async (basis) => {
    const dates = { start: day("2026-09-05"), end: day("2026-09-09") };
    const { user } = renderToday(
      await openAccount(expectedPeriodPolicies(dates, basis)),
    );
    await user.click(
      await screen.findByRole("button", { name: "How this is estimated" }),
    );
    const texts = renderedTexts(document.body);
    expect(texts).toContain("Period in 5 days");
    expect(texts.join()).toContain("from the start of your last period.");
    expect(forbiddenWording(texts)).toEqual([]);
  },
);

test("a very late Today, its check-in, its Calendar link and its failed-save alert have no forbidden wording", async () => {
  const dates = { start: day("2026-08-08"), end: day("2026-08-12") };
  const device = { failing: false };
  const { user } = renderToday(
    await openAccount(expectedPeriodPolicies(dates, shortCycle), {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    }),
  );
  const notYet = await screen.findByRole("button", { name: "Not yet" });
  device.failing = true;
  await user.click(notYet);
  await screen.findByRole("alert");
  const texts = renderedTexts(document.body);
  expect(texts).toContain("Period 23 days late");
  expect(texts).toContain("Forgot to log one? Add it in Calendar");
  expect(texts).toContain("Has your period started?");
  expect(texts).toContain("Your answer wasn’t saved");
  expect(forbiddenWording(texts)).toEqual([]);
});

test("Insights has no forbidden wording", () => {
  renderComponent(
    <Insights
      account={{ today: () => day("2026-12-22") }}
      history={{
        periods: readPeriods([
          ["2026-10-06", "2026-10-10"],
          ["2026-11-02", "2026-11-05"],
          ["2026-12-02"],
        ]),
        symptoms: readSymptoms(),
      }}
    />,
  );
  const texts = renderedTexts(document.body);
  expect(texts).toContain("Cycle length");
  expect(forbiddenWording(texts)).toEqual([]);
});

test("Calendar's expected period, its heads-up and its marks sheet have no forbidden wording", async () => {
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
    policies: expectedPeriodPolicies(
      { start: day("2026-12-24"), end: day("2026-12-28") },
      shortCycle,
    ),
  });
  onTestFinished(close);
  await recordPeriodForTest(account, ["2026-11-26", "2026-11-30"]);
  const { user } = renderComponent(<CalendarTab account={account} />);
  const texts: string[] = [];
  const tap = async (name: string) => {
    await user.click(await screen.findByRole("button", { name }));
    texts.push(...renderedTexts(document.body));
  };
  await tap(
    "Wednesday, December 23, estimated fertile window, spotting possible",
  );
  await tap("Thursday, December 24, expected period, spotting possible");
  await tap("What do the marks mean?");
  expect(texts).toEqual(
    expect.arrayContaining([
      "Your period is expected Dec 24.",
      "Dec 24 to 28",
      "Estimated",
    ]),
  );
  expect(forbiddenWording(texts)).toEqual([]);
});

test("Calendar's late period, its card and its marks sheet have no forbidden wording", async () => {
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-31", "12:00", "UTC"),
    policies: expectedPeriodPolicies(
      { start: day("2026-12-29"), end: day("2027-01-02") },
      shortCycle,
    ),
  });
  onTestFinished(close);
  await recordPeriodForTest(account, ["2026-12-03", "2026-12-07"]);
  const { user } = renderComponent(<CalendarTab account={account} />);
  const texts: string[] = [];
  const tap = async (name: string) => {
    await user.click(await screen.findByRole("button", { name }));
    texts.push(...renderedTexts(document.body));
  };
  await tap("Tuesday, December 29, late period, expected this day");
  await tap("What do the marks mean?");
  expect(texts).toEqual(
    expect.arrayContaining(["Late period", "Expected Dec 29", "Estimated"]),
  );
  expect(forbiddenWording(texts)).toEqual([]);
});

test("the forecast has no forbidden wording", async () => {
  const forecast = await (await openAccount()).readForecast();
  if (forecast.kind !== "read") throw new Error(forecast.kind);
  expect(
    forbiddenWording(
      Object.values(forecast.value).map((result) => JSON.stringify(result)),
    ),
  ).toEqual([]);
});

test("no line of the app's copy templates has forbidden wording", () => {
  const lines = Object.values(templates).flatMap((file) => file.split("\n"));
  expect(lines.length).toBeGreaterThan(1000);
  expect(forbiddenWording(lines)).toEqual([]);
});

test("the incomplete-history reason names the first day when the last is unknown", () => {
  expect(
    noEstimateReason("incomplete-history", { start: day("2026-10-03") }),
  ).toBe("Your history after October 3 is marked incomplete.");
});
