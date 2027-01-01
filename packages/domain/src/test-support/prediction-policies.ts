import type {
  CalendarDate,
  PredictionPolicies,
  PredictionResults,
  UnavailableReason,
} from "../index";
import { addDays } from "../index";

const basis = { kind: "starting-cycle", cycleLength: 28 } as const;

const around = (date: CalendarDate) => ({
  first: addDays(date, -1),
  last: addDays(date, 1),
});

const nextCycles = <Value>(
  of: (date: CalendarDate) => Value,
  from: CalendarDate,
) =>
  [
    of(from),
    of(addDays(from, basis.cycleLength)),
    of(addDays(from, basis.cycleLength * 2)),
  ] as const;

export const availablePolicies: PredictionPolicies = {
  expectedPeriod: {
    id: "test-policy-expected-period",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: {
        start: addDays(referenceDate, 9),
        end: addDays(referenceDate, 13),
      },
      basis,
    }),
  },
  estimatedOvulationDate: {
    id: "test-policy-ovulation",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: nextCycles((date) => date, referenceDate),
      basis,
    }),
  },
  fertileWindowEstimate: {
    id: "test-policy-fertile-window",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: nextCycles(around, referenceDate),
      basis,
    }),
  },
  estimatedCyclePhase: {
    id: "test-policy-phase",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: {
        phase: "luteal",
        start: referenceDate,
        lutealStart: referenceDate,
      },
      basis,
    }),
  },
};

type ExpectedPeriod = Extract<
  PredictionResults["expectedPeriod"],
  { kind: "available" }
>;

export const expectedPeriodPolicies = (
  estimate: ExpectedPeriod["estimate"],
  basis: ExpectedPeriod["basis"],
): PredictionPolicies => ({
  ...availablePolicies,
  expectedPeriod: {
    ...availablePolicies.expectedPeriod,
    evaluate: () => ({ kind: "available", estimate, basis }),
  },
});

export const latestStartPolicies: PredictionPolicies = {
  ...availablePolicies,
  expectedPeriod: {
    ...availablePolicies.expectedPeriod,
    evaluate: ({ periodHistory }) => {
      const latest = periodHistory
        .map(({ start }) => start)
        .toSorted()
        .at(-1);
      return latest === undefined
        ? { kind: "unavailable", reason: "insufficient-history" }
        : {
            kind: "available",
            estimate: {
              start: addDays(latest, basis.cycleLength),
              end: addDays(latest, basis.cycleLength + 4),
            },
            basis,
          };
    },
  },
};

export function unavailablePolicies(
  reason: UnavailableReason,
): PredictionPolicies {
  const evaluate = () => ({ kind: "unavailable", reason }) as const;
  return {
    expectedPeriod: {
      ...availablePolicies.expectedPeriod,
      evaluate,
    },
    estimatedOvulationDate: {
      ...availablePolicies.estimatedOvulationDate,
      evaluate,
    },
    fertileWindowEstimate: {
      ...availablePolicies.fertileWindowEstimate,
      evaluate,
    },
    estimatedCyclePhase: {
      ...availablePolicies.estimatedCyclePhase,
      evaluate,
    },
  };
}
