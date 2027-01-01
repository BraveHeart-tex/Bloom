import { compareCalendarDates, inclusiveSpan } from "./calendar-date";
import type { CalendarDate } from "./calendar-date";
import type { IncompleteHistoryGap, PeriodId } from "./incomplete-history-gap";
import type { Period } from "./period";
import type { OngoingContraceptionContext } from "./prediction-context";

interface PeriodRecord extends Period {
  readonly id: PeriodId;
}

export interface PredictionContext {
  readonly contraception: OngoingContraceptionContext;
  readonly manualPause: boolean;
  readonly setCycleLength?: number;
  readonly usualPeriodLength?: number;
}

interface DateRange {
  readonly first: CalendarDate;
  readonly last: CalendarDate;
}

type NextCycles<Value> = readonly [Value, Value, Value];

interface ExpectedPeriod {
  readonly start: CalendarDate;
  readonly end: CalendarDate;
}

interface TrackedPeriod extends ExpectedPeriod {
  readonly later: readonly ExpectedPeriod[];
  readonly daysLate?: number;
}

interface EstimatedCyclePhase {
  readonly phase: "follicular" | "luteal";
  readonly start: CalendarDate;
  readonly lutealStart: CalendarDate;
}

type UncertaintyBasis = { readonly cycleLength: number } & (
  | { readonly kind: "set-cycle-length" }
  | { readonly kind: "starting-cycle" }
  | {
      readonly kind: "recorded-cycles";
      readonly count: number;
      readonly mean: number;
      readonly shortest: number;
      readonly longest: number;
    }
);

export type UnavailableReason =
  | "output-not-enabled"
  | "insufficient-history"
  | "incomplete-history"
  | "awaiting-period-after-contraception"
  | "unsupported-cycle-length"
  | "period-late";

interface Unavailable {
  readonly kind: "unavailable";
  readonly reason: UnavailableReason;
}

interface Paused {
  readonly kind: "paused";
  readonly reason: "manual-pause" | "hormonal-contraception";
}

interface Estimated<Estimate> {
  readonly kind: "available";
  readonly estimate: Estimate;
  readonly basis: UncertaintyBasis;
}

export interface Provenance {
  readonly policyId: PolicyId;
  readonly policyVersion: number;
  readonly referenceDate: CalendarDate;
}

export type PredictionResult<Estimate, From = Provenance> =
  (Estimated<Estimate> & { readonly provenance: From }) | Unavailable | Paused;

type PolicyId =
  | "possible-start-calendar"
  | "ovulation-calendar"
  | "fertile-window-calendar"
  | "phase-calendar"
  | `test-policy-${string}`;

interface PolicyInput {
  readonly periodHistory: readonly PeriodRecord[];
  readonly gaps: readonly IncompleteHistoryGap[];
  readonly contraception: OngoingContraceptionContext;
  readonly referenceDate: CalendarDate;
  readonly setCycleLength: number | undefined;
}

interface ExpectedPeriodInput extends PolicyInput {
  readonly usualPeriodLength: number | undefined;
}

interface Policy<Estimate, Input = PolicyInput> {
  readonly id: PolicyId;
  readonly version: number;
  readonly evaluate: (input: Input) => Estimated<Estimate> | Unavailable;
}

export interface PredictionPolicies {
  readonly expectedPeriod: Policy<
    NextCycles<ExpectedPeriod>,
    ExpectedPeriodInput
  >;
  readonly estimatedOvulationDate: Policy<NextCycles<CalendarDate>>;
  readonly fertileWindowEstimate: Policy<NextCycles<DateRange>>;
  readonly estimatedCyclePhase: Policy<EstimatedCyclePhase>;
}

export interface PredictionResults<From = Provenance> {
  readonly expectedPeriod: PredictionResult<TrackedPeriod, From>;
  readonly estimatedOvulationDate: PredictionResult<
    NextCycles<CalendarDate>,
    From
  >;
  readonly fertileWindowEstimate: PredictionResult<NextCycles<DateRange>, From>;
  readonly estimatedCyclePhase: PredictionResult<EstimatedCyclePhase, From>;
}

const notEnabled = (): Unavailable => ({
  kind: "unavailable",
  reason: "output-not-enabled",
});

export const shippedPolicies: PredictionPolicies = {
  expectedPeriod: {
    id: "possible-start-calendar",
    version: 2,
    evaluate: notEnabled,
  },
  estimatedOvulationDate: {
    id: "ovulation-calendar",
    version: 1,
    evaluate: notEnabled,
  },
  fertileWindowEstimate: {
    id: "fertile-window-calendar",
    version: 1,
    evaluate: notEnabled,
  },
  estimatedCyclePhase: {
    id: "phase-calendar",
    version: 1,
    evaluate: notEnabled,
  },
};

function pauseOf(context: PredictionContext): Paused | undefined {
  if (context.manualPause) {
    return { kind: "paused", reason: "manual-pause" };
  }
  return context.contraception.status === "using"
    ? { kind: "paused", reason: "hormonal-contraception" }
    : undefined;
}

function apply<Estimate, Input extends PolicyInput>(
  policy: Policy<Estimate, Input>,
  input: Input,
): PredictionResult<Estimate> {
  const outcome = policy.evaluate(input);
  return outcome.kind === "unavailable"
    ? outcome
    : {
        ...outcome,
        provenance: {
          policyId: policy.id,
          policyVersion: policy.version,
          referenceDate: input.referenceDate,
        },
      };
}

function trackNext(
  result: PredictionResult<NextCycles<ExpectedPeriod>>,
  referenceDate: CalendarDate,
): PredictionResult<TrackedPeriod> {
  if (result.kind !== "available") return result;
  const [next, ...later] = result.estimate;
  if (compareCalendarDates(referenceDate, next.start) <= 0) {
    return { ...result, estimate: { ...next, later } };
  }
  const daysLate = inclusiveSpan(next.start, referenceDate) - 1;
  return { ...result, estimate: { ...next, later: [], daysLate } };
}

export function evaluate(
  periodHistory: readonly PeriodRecord[],
  gaps: readonly IncompleteHistoryGap[],
  context: PredictionContext,
  referenceDate: CalendarDate,
  policy: PredictionPolicies,
): PredictionResults {
  const paused = pauseOf(context);
  if (paused !== undefined) {
    return {
      expectedPeriod: paused,
      estimatedOvulationDate: paused,
      fertileWindowEstimate: paused,
      estimatedCyclePhase: paused,
    };
  }
  const { contraception, setCycleLength, usualPeriodLength } = context;
  const input = {
    periodHistory,
    gaps,
    contraception,
    referenceDate,
    setCycleLength,
  };
  return {
    expectedPeriod: trackNext(
      apply(policy.expectedPeriod, { ...input, usualPeriodLength }),
      referenceDate,
    ),
    estimatedOvulationDate: apply(policy.estimatedOvulationDate, input),
    fertileWindowEstimate: apply(policy.fertileWindowEstimate, input),
    estimatedCyclePhase: apply(policy.estimatedCyclePhase, input),
  };
}
