import type { UnavailableReason } from "@bloom/domain";
import { monthDay } from "./dates.ts";
import type { RecordedPeriod } from "./period-date-form.tsx";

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
