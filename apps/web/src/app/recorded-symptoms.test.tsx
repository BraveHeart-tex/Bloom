import { day } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import {
  type Dates,
  readPeriods,
  readSymptoms,
} from "../test-support/insights-history.ts";
import { renderComponent } from "../test-support/render-component.ts";
import { Insights } from "./insights.tsx";

const december: readonly Dates[] = [["2026-12-08", "2026-12-12"]];
const cramps = { "cramps-pain": "mild" } as const;
const headache = { headache: "severe" } as const;

const show = (
  periods: readonly Dates[],
  symptoms: Parameters<typeof readSymptoms>[0],
) =>
  renderComponent(
    <Insights
      account={{ today: () => day("2026-12-22") }}
      history={{
        periods: readPeriods(periods),
        symptoms: readSymptoms(symptoms),
      }}
    />,
  );

const section = () => within(screen.getByRole("region", { name: "Symptoms" }));
const rows = () =>
  section()
    .getAllByRole("button")
    .map((row) =>
      [...row.querySelectorAll("span:not(:has(span, svg))")]
        .map(({ textContent }) => textContent)
        .filter(Boolean),
    );

test("each recorded symptom has its latest date, with another year named, and its total days, and one never logged is not mentioned", async () => {
  const { expectAccessible } = show(december, {
    "2025-11-18": cramps,
    "2026-12-09": cramps,
    "2026-12-07": { ...cramps, bloating: "unspecified" },
    "2025-12-09": headache,
  });
  expect(rows()).toEqual([
    ["Cramps or pain", "Last logged Dec 9", "3 days"],
    ["Headache", "Last logged Dec 9, 2025", "1 day"],
    ["Bloating", "Last logged Dec 7", "1 day"],
  ]);
  expect(screen.queryByText(/breast tenderness/i)).toBeNull();
  await expectAccessible();
});

test("lower back pain and leg pain each have a row with their name and icon", () => {
  show(december, {
    "2026-12-09": { "leg-pain": "mild", "lower-back-pain": "unspecified" },
    "2026-12-07": { "leg-pain": "severe" },
  });
  expect(rows()).toEqual([
    ["Lower back pain", "Last logged Dec 9", "1 day"],
    ["Leg pain", "Last logged Dec 9", "2 days"],
  ]);
  const [backPain, legPain] = section()
    .getAllByRole("button")
    .map((row) => row.querySelector("svg")?.innerHTML);
  expect(backPain).toBeTruthy();
  expect(legPain).toBeTruthy();
  expect(backPain).not.toBe(legPain);
});

test("a row opens its dates by month, one year at a time with that year's day count", async () => {
  const { user, expectAccessible } = show(december, {
    "2025-08-04": cramps,
    "2026-11-24": cramps,
    "2026-12-02": headache,
    "2026-12-09": cramps,
    "2026-12-07": cramps,
  });
  await user.click(section().getByRole("button", { name: /^Cramps or pain/ }));
  const sheet = within(screen.getByRole("dialog", { name: "Cramps or pain" }));
  const shown = () => ({
    year: sheet.getByRole("status").textContent,
    months: sheet.getAllByRole("term").map((month) => [
      month.textContent,
      ...within(month.parentElement ?? month)
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent),
    ]),
  });
  const latest = {
    year: "2026 3 days",
    months: [
      ["December", "7", "9"],
      ["November", "24"],
    ],
  };
  expect(shown()).toEqual(latest);
  await expectAccessible();
  await user.click(sheet.getByRole("button", { name: "Previous year" }));
  expect(shown()).toEqual({ year: "2025 1 day", months: [["August", "4"]] });
  await user.click(sheet.getByRole("button", { name: "Next year" }));
  expect(shown()).toEqual(latest);
  await user.click(sheet.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("with periods but no symptoms, one line says where symptoms will show", () => {
  show(december, {});
  expect(
    section().getByText("Symptoms you log will show up here."),
  ).toBeDefined();
  expect(section().queryByRole("list")).toBeNull();
});

test("with symptoms but no periods, the rows follow No periods yet", async () => {
  const { expectAccessible } = show([], { "2026-12-09": cramps });
  expect(
    screen
      .getAllByRole("region")
      .map((region) => within(region).getByRole("heading").textContent),
  ).toEqual(["No periods yet", "Symptoms"]);
  expect(rows()).toEqual([["Cramps or pain", "Last logged Dec 9", "1 day"]]);
  await expectAccessible();
});
