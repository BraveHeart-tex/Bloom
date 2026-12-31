import type {
  CalendarDate,
  PredictionPolicies,
  PredictionResults,
  UnavailableReason,
} from "../index";
import { addDays } from "../index";

const basis = { kind: "starting-cycle" } as const;

const around = (date: CalendarDate) => ({
  first: addDays(date, -1),
  last: addDays(date, 1),
});

export const availablePolicies: PredictionPolicies = {
  possibleStartWindow: {
    id: "test-policy-possible-start",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: around(addDays(referenceDate, 9)),
      basis,
    }),
  },
  estimatedOvulationDate: {
    id: "test-policy-ovulation",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: { date: referenceDate, range: around(referenceDate) },
      basis,
    }),
  },
  fertileWindowEstimate: {
    id: "test-policy-fertile-window",
    version: 1,
    evaluate: ({ referenceDate }) => ({
      kind: "available",
      estimate: around(referenceDate),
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
        lutealStart: { date: referenceDate, range: around(referenceDate) },
      },
      basis,
    }),
  },
};

type PossibleStart = Extract<
  PredictionResults["possibleStartWindow"],
  { kind: "available" }
>;

export const possibleStartPolicies = (
  estimate: PossibleStart["estimate"],
  basis: PossibleStart["basis"],
): PredictionPolicies => ({
  ...availablePolicies,
  possibleStartWindow: {
    ...availablePolicies.possibleStartWindow,
    evaluate: () => ({ kind: "available", estimate, basis }),
  },
});

export function unavailablePolicies(
  reason: UnavailableReason,
): PredictionPolicies {
  const evaluate = () => ({ kind: "unavailable", reason }) as const;
  return {
    possibleStartWindow: {
      ...availablePolicies.possibleStartWindow,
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
