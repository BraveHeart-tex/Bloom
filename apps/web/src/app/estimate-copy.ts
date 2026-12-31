import type { UnavailableReason } from "@bloom/domain";
import type { Forecast } from "../local";
import { daysText, monthDay } from "./dates.ts";
import type { RecordedPeriod } from "./period-date-form.tsx";

export type PossibleStartEstimate = Extract<
  Forecast["possibleStartWindow"],
  { kind: "available" }
>;

const mayDiffer = "Your period may still start earlier or later.";

export function explanationOf(
  basis: PossibleStartEstimate["basis"],
): readonly string[] {
  switch (basis.kind) {
    case "starting-cycle":
      return [
        "Bloom has no recent full cycle to use, so this assumes 28 days, a common length. The dates cover 4 days either side.",
        "Once you record your next period, Bloom uses your own cycles.",
        mayDiffer,
      ];
    case "set-cycle-length":
      return [
        `This uses the ${String(basis.days)}-day cycle you set in Settings, counted from the start of your last period.`,
        mayDiffer,
      ];
    case "recorded-cycles":
      return basis.count === 1
        ? [
            `Your one cycle from the past 6 months was ${daysText(basis.mean)}.`,
            "The dates cover 4 days either side.",
            mayDiffer,
          ]
        : [
            `Your ${String(basis.count)} cycles from the past 6 months averaged ${daysText(basis.mean)}. The shortest was ${String(basis.shortest)} and the longest was ${String(basis.longest)}.`,
            "The dates cover all of these, and at least 4 days either side of the average.",
            mayDiffer,
          ];
  }
}

export function noEstimateReason(
  reason: UnavailableReason,
  { start, end }: Pick<RecordedPeriod, "start" | "end">,
): string | undefined {
  switch (reason) {
    case "incomplete-history":
      return `Your history after ${monthDay(end ?? start)} is marked incomplete.`;
    case "awaiting-period-after-contraception":
      return "Estimates return once you record a period after stopping hormonal contraception.";
    case "output-not-enabled":
    case "insufficient-history":
    case "unsupported-context":
    case "unsupported-variability":
      return undefined;
  }
}
