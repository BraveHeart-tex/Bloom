import type { UnavailableReason } from "@bloom/domain";
import type { Forecast } from "../local";
import { daysText, monthDay } from "./dates.ts";
import type { RecordedPeriod } from "./period-date-form.tsx";

export type ExpectedPeriodEstimate = Extract<
  Forecast["expectedPeriod"],
  { kind: "available" }
>;

const widestRegularVariation = 9;

export function explanationOf(
  basis: ExpectedPeriodEstimate["basis"],
): readonly string[] {
  const length = daysText(basis.cycleLength);
  const cyclesVary = "Cycles vary, so your period may come earlier or later.";
  switch (basis.kind) {
    case "starting-cycle":
      return [
        `Bloom has no recent full cycle to use, so it counts ${length} from the start of your last period.`,
        "Once you record your next period, Bloom uses your own cycles.",
        cyclesVary,
      ];
    case "set-cycle-length":
      return [
        `Bloom counts the ${length} you set in Settings from the start of your last period.`,
        cyclesVary,
      ];
    case "recorded-cycles":
      return [
        `${
          basis.count === 1
            ? "Your one cycle from the past 6 months was"
            : `Your ${String(basis.count)} cycles from the past 6 months averaged`
        } ${length}, so Bloom counts ${length} from the start of your last period.`,
        basis.longest - basis.shortest > widestRegularVariation
          ? "Your cycles vary a lot, so this may shift."
          : cyclesVary,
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
    case "unsupported-cycle-length":
    case "period-late":
      return undefined;
  }
}
