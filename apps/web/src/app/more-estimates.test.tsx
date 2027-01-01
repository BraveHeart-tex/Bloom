import type { PredictionPolicies } from "@bloom/domain";
import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import {
  availablePolicies,
  expectedPeriodPolicies,
  unavailablePolicies,
} from "@bloom/domain/test-support/prediction-policies";
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, test } from "vitest";
import type { AccountSession } from "../local";
import {
  commitForTest,
  openTestAccount,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import {
  forbiddenWording,
  renderedTexts,
} from "../test-support/forbidden-wording.ts";
import { renderComponent } from "../test-support/render-component.ts";
import { useHistory } from "./history.ts";
import { Today } from "./today.tsx";

const basis = { kind: "starting-cycle", cycleLength: 28 } as const;

const expectedFrom = (start: string, cycleLength = 28) =>
  expectedPeriodPolicies(
    { start: day(start), end: day("2027-01-05") },
    { ...basis, cycleLength },
  );

const unsupported = unavailablePolicies("unsupported-cycle-length");

const withoutEstimates = (cycleLength: number): PredictionPolicies => ({
  ...unsupported,
  expectedPeriod: expectedFrom("2027-01-01", cycleLength).expectedPeriod,
});

const estimates = (phase: "follicular" | "luteal"): PredictionPolicies => ({
  ...expectedFrom("2027-01-01"),
  estimatedOvulationDate: {
    ...availablePolicies.estimatedOvulationDate,
    evaluate: () => ({
      kind: "available",
      estimate: [day("2026-12-18"), day("2027-01-16"), day("2027-02-14")],
      basis,
    }),
  },
  fertileWindowEstimate: {
    ...availablePolicies.fertileWindowEstimate,
    evaluate: () => ({
      kind: "available",
      estimate: [
        { first: day("2026-12-13"), last: day("2026-12-18") },
        { first: day("2027-01-11"), last: day("2027-01-16") },
        { first: day("2027-02-09"), last: day("2027-02-14") },
      ],
      basis,
    }),
  },
  estimatedCyclePhase: {
    ...availablePolicies.estimatedCyclePhase,
    evaluate: () => ({
      kind: "available",
      estimate: {
        phase,
        start: day("2026-12-03"),
        lutealStart: day("2026-12-19"),
      },
      basis,
    }),
  },
});

function TodayTab({ account }: { readonly account: AccountSession }) {
  return <Today account={account} history={useHistory(account)} />;
}

async function renderToday(
  policies: PredictionPolicies,
  { hasPeriod = true, today = "2026-12-12" } = {},
) {
  const { account, close } = await openTestAccount({
    policies,
    clock: localClock(today, "12:00", "UTC"),
  });
  onTestFinished(close);
  await commitForTest(account.closeOnboarding());
  if (hasPeriod) {
    await recordPeriodForTest(account, ["2026-12-03", "2026-12-07"]);
  }
  const rendered = renderComponent(
    <MemoryRouter>
      <main>
        <TodayTab account={account} />
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("button", {
    name: /^(Record period|Log period)$/,
  });
  return rendered;
}

const section = () => screen.queryByRole("region", { name: "More estimates" });
const rows = () =>
  within(screen.getByRole("region", { name: "More estimates" }))
    .getAllByRole("button")
    .map((row) => row.textContent);

test("More estimates lists each result with one value after Log today, with the pregnancy note", async () => {
  const { expectAccessible } = await renderToday(estimates("follicular"));

  expect(
    screen
      .getAllByRole("heading", { level: 2 })
      .map(({ textContent }) => textContent),
  ).toEqual(["Log today", "More estimates"]);
  expect(rows()).toEqual([
    "Cycle phase Follicular phase",
    "Ovulation Around Dec 18",
    "Fertile window Dec 13 to 18",
  ]);
  expect(
    screen.getByText("Don’t use these to prevent pregnancy."),
  ).toBeDefined();
  await expectAccessible();
});

test.each([
  {
    row: "Cycle phase",
    phase: "follicular",
    text: [
      "Follicular phase",
      "Luteal phase starts around December 19",
      "Your follicular phase runs from the start of your period through ovulation. Your luteal phase follows, until your next period.",
      "Cycles vary, so the change can come earlier or later.",
    ],
  },
  {
    row: "Cycle phase",
    phase: "luteal",
    text: [
      "Luteal phase",
      "Since around December 19",
      "Your follicular phase runs from the start of your period through ovulation. Your luteal phase follows, until your next period.",
      "Cycles vary, so the change can come earlier or later.",
    ],
  },
  {
    row: "Ovulation",
    phase: "follicular",
    text: [
      "Around December 18",
      "Bloom counts back 14 days from your next expected period.",
      "Cycles vary, so ovulation can come earlier or later.",
    ],
  },
  {
    row: "Fertile window",
    phase: "follicular",
    text: [
      "December 13 to 18",
      "The fertile window is the 5 days before ovulation and the day itself.",
      "Cycles vary, so it can come earlier or later. Don’t use it to prevent pregnancy.",
    ],
  },
] as const)(
  "$row ($phase) opens its result, then its explanation, and closing returns to the row",
  async ({ row, phase, text }) => {
    const { user } = await renderToday(estimates(phase));
    const opener = screen.getByRole("button", { name: new RegExp(`^${row}`) });

    await user.click(opener);
    const sheet = await screen.findByRole("dialog", { name: row });
    expect(
      [...sheet.querySelectorAll("p")].map(({ textContent }) => textContent),
    ).toEqual(text);
    expect(forbiddenWording(renderedTexts(document.body))).toEqual([]);

    await user.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(document.activeElement).toBe(opener);
  },
);

test.each([
  {
    today: "2026-12-18",
    expected: ["Ovulation Around Dec 18", "Fertile window Dec 13 to 18"],
  },
  {
    today: "2026-12-19",
    expected: ["Ovulation Around Jan 16", "Fertile window Jan 11 to 16"],
  },
])(
  "on $today each row shows the first value that has not passed",
  async ({ today, expected }) => {
    await renderToday(estimates("follicular"), { today });

    expect(rows().slice(1)).toEqual(expected);
  },
);

test.each([
  {
    row: "Ovulation",
    text: [
      "Around January 16",
      "This is in your next cycle. Bloom counts back 14 days from the expected period at its end.",
      "Cycles vary, so ovulation can come earlier or later.",
    ],
  },
  {
    row: "Fertile window",
    text: [
      "January 11 to 16",
      "This is in your next cycle. The fertile window is the 5 days before ovulation and the day itself.",
      "Cycles vary, so it can come earlier or later. Don’t use it to prevent pregnancy.",
    ],
  },
])(
  "the $row sheet of a next-cycle value says it is in the next cycle",
  async ({ row, text }) => {
    const { user } = await renderToday(estimates("luteal"), {
      today: "2026-12-27",
    });

    await user.click(
      screen.getByRole("button", { name: new RegExp(`^${row}`) }),
    );
    const sheet = await screen.findByRole("dialog", { name: row });

    expect(
      [...sheet.querySelectorAll("p")].map(({ textContent }) => textContent),
    ).toEqual(text);
    expect(forbiddenWording(renderedTexts(document.body))).toEqual([]);
  },
);

test("an output that is not enabled has no row", async () => {
  await renderToday({
    ...estimates("follicular"),
    estimatedCyclePhase:
      unavailablePolicies("output-not-enabled").estimatedCyclePhase,
    fertileWindowEstimate:
      unavailablePolicies("output-not-enabled").fertileWindowEstimate,
  });

  expect(rows()).toEqual(["Ovulation Around Dec 18"]);
});

test.each([21, 42])(
  "with a cycle of %i days, each row reads No estimate and opens only the reason",
  async (cycleLength) => {
    const { user } = await renderToday(withoutEstimates(cycleLength));

    expect(rows()).toEqual([
      "Cycle phase No estimate",
      "Ovulation No estimate",
      "Fertile window No estimate",
    ]);
    expect(
      screen.queryByText("Don’t use these to prevent pregnancy."),
    ).toBeNull();

    for (const row of ["Cycle phase", "Ovulation", "Fertile window"]) {
      await user.click(
        screen.getByRole("button", { name: new RegExp(`^${row}`) }),
      );
      const sheet = await screen.findByRole("dialog", { name: row });
      expect(
        [...sheet.querySelectorAll("p")].map(({ textContent }) => textContent),
      ).toEqual([
        `This estimate works for cycles of 24 to 38 days. Yours is ${String(cycleLength)}.`,
      ]);
      expect(forbiddenWording(renderedTexts(document.body))).toEqual([]);
      await user.click(within(sheet).getByRole("button", { name: "Done" }));
    }
  },
);

test("one estimate keeps the pregnancy note, and an output that is not enabled still has no row", async () => {
  await renderToday({
    ...estimates("follicular"),
    estimatedCyclePhase:
      unavailablePolicies("output-not-enabled").estimatedCyclePhase,
    fertileWindowEstimate: unsupported.fertileWindowEstimate,
  });

  expect(rows()).toEqual([
    "Ovulation Around Dec 18",
    "Fertile window No estimate",
  ]);
  expect(
    screen.getByText("Don’t use these to prevent pregnancy."),
  ).toBeDefined();
});

test.each([
  {
    name: "no output is enabled",
    policies: expectedFrom("2027-01-01"),
    hidden: [
      "estimatedOvulationDate",
      "fertileWindowEstimate",
      "estimatedCyclePhase",
    ],
  },
  {
    name: "there is no expected period",
    policies: {
      ...estimates("follicular"),
      expectedPeriod: unavailablePolicies("output-not-enabled").expectedPeriod,
    },
    hidden: [],
  },
  {
    name: "the period is late",
    policies: {
      ...estimates("follicular"),
      expectedPeriod: expectedFrom("2026-12-10").expectedPeriod,
    },
    hidden: [],
  },
] as const)("there is no section while $name", async ({ policies, hidden }) => {
  const off = unavailablePolicies("output-not-enabled");
  await renderToday({
    ...policies,
    ...Object.fromEntries(hidden.map((output) => [output, off[output]])),
  });

  expect(section()).toBeNull();
});

test("with no period recorded there is no section", async () => {
  await renderToday(estimates("follicular"), { hasPeriod: false });

  expect(section()).toBeNull();
});
