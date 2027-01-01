import type {
  CalendarDate,
  PredictionPolicies,
  PredictionResults,
  UnavailableReason,
} from "../index";
import { addDays, inclusiveSpan } from "../index";

const basis = { kind: "starting-cycle", cycleLength: 28 } as const;

const around = (date: CalendarDate) => ({
  first: addDays(date, -1),
  last: addDays(date, 1),
});

const fiveDays = (start: CalendarDate) => ({ start, end: addDays(start, 4) });

const nextCycles = <Value>(
  of: (date: CalendarDate) => Value,
  from: CalendarDate,
  cycleLength: number = basis.cycleLength,
) =>
  [
    of(from),
    of(addDays(from, cycleLength)),
    of(addDays(from, cycleLength * 2)),
  ] as const;

export const availablePolicies: PredictionPolicies = {
  expectedPeriod: {
    id: "test-policy-expected-period",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: nextCycles(fiveDays, addDays(referenceDate, 9)),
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
  { start, end }: Pick<ExpectedPeriod["estimate"], "start" | "end">,
  basis: ExpectedPeriod["basis"],
): PredictionPolicies => ({
  ...availablePolicies,
  expectedPeriod: {
    ...availablePolicies.expectedPeriod,
    evaluate: () => ({
      kind: "available",
      estimate: nextCycles(
        (from) => ({
          start: from,
          end: addDays(from, inclusiveSpan(start, end) - 1),
        }),
        start,
        basis.cycleLength,
      ),
      basis,
    }),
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
            estimate: nextCycles(fiveDays, addDays(latest, basis.cycleLength)),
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
