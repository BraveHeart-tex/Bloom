import type { UnavailableReason } from "@bloom/domain";
import { day } from "@bloom/domain/test-support/calendar-dates";
import {
  availablePolicies,
  unavailablePolicies,
} from "@bloom/domain/test-support/prediction-policies";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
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
import { noEstimateReason } from "./estimate-copy.ts";
import { useHistory } from "./history.ts";
import { Insights } from "./insights.tsx";
import { Today } from "./today.tsx";

const reasons = [
  "output-not-enabled",
  "insufficient-history",
  "incomplete-history",
  "awaiting-period-after-contraception",
  "unsupported-context",
  "unsupported-variability",
] as const satisfies readonly UnavailableReason[];

const templates = import.meta.glob<string>(
  ["./**/*.{ts,tsx}", "../ui/**/*.{ts,tsx}", "!./**/*.test.{ts,tsx}"],
  { query: "?raw", import: "default", eager: true },
);

const openAccount = async (policies = availablePolicies) => {
  const { account, close } = await openTestAccount({ policies });
  onTestFinished(close);
  await commitForTest(account.closeOnboarding());
  await recordPeriodForTest(account, ["2026-08-03", "2026-08-07"]);
  return account;
};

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
  const account = await openAccount(unavailablePolicies(reason));
  function TodayTab() {
    return <Today account={account} history={useHistory(account)} />;
  }
  renderComponent(
    <MemoryRouter>
      <TodayTab />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Record period" });
  const texts = renderedTexts(document.body);
  expect(texts).toContain("Record period");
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
