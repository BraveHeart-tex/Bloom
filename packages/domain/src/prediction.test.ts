import * as fc from "fast-check";
import { describe, expect, expectTypeOf, test } from "vitest";
import {
  addDays,
  contraceptionContextNotSet,
  evaluate,
  shippedPolicies,
  summarizeCycles,
} from "./index";
import type {
  CalendarDate,
  DailyObservation,
  IncompleteHistoryGap,
  OngoingContraceptionContext,
  PredictionContext,
  PredictionPolicies,
  SexualEncounter,
} from "./index";
import { calendarDates, day } from "./test-support/calendar-dates";
import {
  dailyObservations,
  sexualEncounters,
} from "./test-support/logging-records";
import { gappedHistories } from "./test-support/periods";
import {
  availablePolicies,
  latestStartPolicies,
  unavailablePolicies,
} from "./test-support/prediction-policies";

const referenceDate = day("2024-03-10");
const unpaused: PredictionContext = {
  contraception: contraceptionContextNotSet,
  manualPause: false,
};
const outputs = [
  "expectedPeriod",
  "estimatedOvulationDate",
  "fertileWindowEstimate",
  "estimatedCyclePhase",
] as const;

const forEveryOutput = <T>(value: T) =>
  Object.fromEntries(outputs.map((output) => [output, value]));

const unpausedContexts = (): fc.Arbitrary<PredictionContext> =>
  fc
    .tuple(
      fc.constantFrom<OngoingContraceptionContext>(
        {},
        { status: "not-using" },
        { status: "not-using", lastChangedAwayFromUsing: day("2024-02-01") },
      ),
      fc.option(fc.integer({ min: 15, max: 90 }), { nil: undefined }),
    )
    .map(([contraception, setCycleLength]) => ({
      contraception,
      manualPause: false,
      ...(setCycleLength === undefined ? {} : { setCycleLength }),
    }));

describe("prediction evaluation", () => {
  test("enables no shipped output for any unpaused history (A5.1)", async () => {
    await fc.assert(
      fc.property(
        gappedHistories(),
        unpausedContexts(),
        calendarDates(),
        ({ periods, gaps }, context, date) => {
          expect(
            evaluate(periods, gaps, context, date, shippedPolicies),
          ).toEqual(
            forEveryOutput({
              kind: "unavailable",
              reason: "output-not-enabled",
            }),
          );
        },
      ),
    );
  });

  test.each<{
    name: string;
    context: PredictionContext;
    reason: string;
  }>([
    {
      name: "manual pause",
      context: { ...unpaused, manualPause: true },
      reason: "manual-pause",
    },
    {
      name: "contraception Using",
      context: { ...unpaused, contraception: { status: "using" } },
      reason: "hormonal-contraception",
    },
  ])("pauses every output on $name", ({ context, reason }) => {
    expect(evaluate([], [], context, referenceDate, availablePolicies)).toEqual(
      forEveryOutput({ kind: "paused", reason }),
    );
  });

  test("records the policy and reference date on every available result", () => {
    const results = evaluate(
      [],
      [],
      unpaused,
      referenceDate,
      availablePolicies,
    );

    for (const output of outputs) {
      expect(results[output]).toMatchObject({
        kind: "available",
        provenance: {
          policyId: availablePolicies[output].id,
          policyVersion: availablePolicies[output].version,
          referenceDate,
        },
      });
    }
  });

  test.each(outputs)("changes only %s when its policy changes", (output) => {
    const evaluateWith = (policies: PredictionPolicies) =>
      evaluate([], [], unpaused, referenceDate, policies);
    const unavailable = unavailablePolicies("insufficient-history");

    expect(
      evaluateWith({ ...availablePolicies, [output]: unavailable[output] }),
    ).toEqual({
      ...evaluateWith(availablePolicies),
      [output]: { kind: "unavailable", reason: "insufficient-history" },
    });
  });

  test("changes no result when observations and encounters change", async () => {
    const basis = { kind: "starting-cycle", cycleLength: 28 } as const;
    const dateFrom = (input: { referenceDate: CalendarDate }) =>
      addDays(input.referenceDate, JSON.stringify(input).length);
    const rangeFrom = (input: { referenceDate: CalendarDate }) => ({
      first: dateFrom(input),
      last: dateFrom(input),
    });
    const periodFrom = (input: { referenceDate: CalendarDate }) => ({
      start: dateFrom(input),
      end: dateFrom(input),
    });
    const inputReadingPolicies: PredictionPolicies = {
      expectedPeriod: {
        ...availablePolicies.expectedPeriod,
        evaluate: (input) => ({
          kind: "available",
          estimate: [periodFrom(input), periodFrom(input), periodFrom(input)],
          basis,
        }),
      },
      estimatedOvulationDate: {
        ...availablePolicies.estimatedOvulationDate,
        evaluate: (input) => ({
          kind: "available",
          estimate: [dateFrom(input), dateFrom(input), dateFrom(input)],
          basis,
        }),
      },
      fertileWindowEstimate: {
        ...availablePolicies.fertileWindowEstimate,
        evaluate: (input) => ({
          kind: "available",
          estimate: [rangeFrom(input), rangeFrom(input), rangeFrom(input)],
          basis,
        }),
      },
      estimatedCyclePhase: {
        ...availablePolicies.estimatedCyclePhase,
        evaluate: (input) => ({
          kind: "available",
          estimate: {
            phase: "luteal",
            start: dateFrom(input),
            lutealStart: dateFrom(input),
          },
          basis,
        }),
      },
    };

    await fc.assert(
      fc.property(
        gappedHistories(),
        unpausedContexts(),
        fc.array(dailyObservations(), { maxLength: 5 }),
        fc.array(sexualEncounters(), { maxLength: 5 }),
        ({ periods, gaps }, context, observations, encounters) => {
          const everythingRecorded = { ...context, observations, encounters };
          expect(
            evaluate(
              periods,
              gaps,
              everythingRecorded,
              referenceDate,
              inputReadingPolicies,
            ),
          ).toEqual(
            evaluate(
              periods,
              gaps,
              context,
              referenceDate,
              inputReadingPolicies,
            ),
          );
        },
      ),
    );
  });

  test("expects the next 3 periods, each with its start and last day, and the cycle length in use", () => {
    const { expectedPeriod } = evaluate(
      [],
      [],
      unpaused,
      referenceDate,
      availablePolicies,
    );

    expect(expectedPeriod).toMatchObject({
      estimate: {
        start: "2024-03-19",
        end: "2024-03-23",
        later: [
          { start: "2024-04-16", end: "2024-04-20" },
          { start: "2024-05-14", end: "2024-05-18" },
        ],
      },
      basis: { cycleLength: 28 },
    });
    expectTypeOf(expectedPeriod)
      .extract<{ kind: "available" }>()
      .toHaveProperty("estimate")
      .toEqualTypeOf<{
        readonly start: CalendarDate;
        readonly end: CalendarDate;
        readonly later: readonly {
          readonly start: CalendarDate;
          readonly end: CalendarDate;
        }[];
        readonly daysLate?: number;
      }>();
  });

  test.each([
    ["the day before the expected start", "2024-03-28", undefined],
    ["the expected start", "2024-03-29", undefined],
    ["the day after", "2024-03-30", 1],
    ["a whole cycle after", "2024-04-26", 28],
  ])(
    "on %s the period is late by the days since, and later periods wait for a new start",
    (_, date, daysLate) => {
      const { expectedPeriod } = evaluate(
        [{ id: "period-1", start: day("2024-03-01") }],
        [],
        unpaused,
        day(date),
        latestStartPolicies,
      );

      expect(expectedPeriod).toHaveProperty("estimate", {
        start: "2024-03-29",
        end: "2024-04-02",
        ...(daysLate === undefined
          ? {
              later: [
                { start: "2024-04-26", end: "2024-04-30" },
                { start: "2024-05-24", end: "2024-05-28" },
              ],
            }
          : { later: [], daysLate }),
      });
    },
  );

  test("a passing day never moves the expected start (A5.4)", async () => {
    await fc.assert(
      fc.property(
        gappedHistories().filter(({ periods }) => periods.length > 0),
        fc.integer({ min: 0, max: 2000 }),
        ({ ordered, periods, gaps }, days) => {
          const latest = ordered.at(-1)?.start ?? referenceDate;
          const expectedOn = (date: CalendarDate) =>
            evaluate(periods, gaps, unpaused, date, latestStartPolicies)
              .expectedPeriod;

          expect(expectedOn(addDays(latest, days))).toMatchObject({
            kind: "available",
            estimate: { start: addDays(latest, 28), end: addDays(latest, 32) },
          });
        },
      ),
    );
  });

  test("estimates ovulation and the luteal start as one date for each of the next 3 cycles", () => {
    const {
      estimatedOvulationDate,
      fertileWindowEstimate,
      estimatedCyclePhase,
    } = evaluate([], [], unpaused, referenceDate, availablePolicies);

    const cycles = [0, 28, 56].map((days) => addDays(referenceDate, days));
    expect(estimatedOvulationDate).toMatchObject({ estimate: cycles });
    expect(fertileWindowEstimate).toMatchObject({
      estimate: cycles.map((date) => ({
        first: addDays(date, -1),
        last: addDays(date, 1),
      })),
    });
    expect(estimatedCyclePhase).toMatchObject({
      estimate: { lutealStart: referenceDate },
    });
    expectTypeOf(estimatedOvulationDate)
      .extract<{ kind: "available" }>()
      .toHaveProperty("estimate")
      .toEqualTypeOf<readonly [CalendarDate, CalendarDate, CalendarDate]>();
    expectTypeOf(estimatedCyclePhase)
      .extract<{ kind: "available" }>()
      .toHaveProperty("estimate")
      .toHaveProperty("lutealStart")
      .toEqualTypeOf<CalendarDate>();
  });

  test("gives every policy the set cycle length and only the expected period's the usual period length", () => {
    const seen: Record<string, object> = {};
    const recording = Object.fromEntries(
      outputs.map((output) => [
        output,
        {
          ...availablePolicies[output],
          evaluate: (input: object) => {
            seen[output] = input;
            return { kind: "unavailable", reason: "insufficient-history" };
          },
        },
      ]),
    ) as unknown as PredictionPolicies;

    evaluate(
      [],
      [],
      { ...unpaused, setCycleLength: 30, usualPeriodLength: 6 },
      referenceDate,
      recording,
    );

    for (const output of outputs) {
      expect(seen[output]).toHaveProperty("setCycleLength", 30);
    }
    expect(seen.expectedPeriod).toHaveProperty("usualPeriodLength", 6);
    for (const output of outputs.slice(1)) {
      expect(seen[output]).not.toHaveProperty("usualPeriodLength");
    }
  });

  test("admits only the Prediction contract's inputs", () => {
    expectTypeOf(evaluate).parameters.toEqualTypeOf<
      [
        periodHistory: readonly {
          readonly id: string;
          readonly start: CalendarDate;
          readonly end?: CalendarDate;
        }[],
        gaps: readonly IncompleteHistoryGap[],
        context: {
          readonly contraception: OngoingContraceptionContext;
          readonly manualPause: boolean;
          readonly setCycleLength?: number;
          readonly usualPeriodLength?: number;
        },
        referenceDate: CalendarDate,
        policy: PredictionPolicies,
      ]
    >();
    type History = Parameters<typeof evaluate>[0];
    expectTypeOf<readonly DailyObservation[]>().not.toExtend<History>();
    expectTypeOf<readonly SexualEncounter[]>().not.toExtend<History>();
    expectTypeOf<ReturnType<typeof summarizeCycles>>().not.toExtend<History>();
  });
});
