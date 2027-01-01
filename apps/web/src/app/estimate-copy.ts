import { compareCalendarDates } from "@bloom/domain";
import type { CalendarDate, UnavailableReason } from "@bloom/domain";
import type { Forecast } from "../local";
import { dateRange, daysText, monthDay } from "./dates.ts";
import type { RecordedPeriod } from "./period-date-form.tsx";

export type ExpectedPeriodEstimate = Extract<
  Forecast["expectedPeriod"],
  { kind: "available" }
>;

export type SecondaryForecast = Pick<
  Forecast,
  | "estimatedCyclePhase"
  | "estimatedOvulationDate"
  | "fertileWindowEstimate"
  | "isContraceptionSet"
>;

export interface MoreEstimate {
  readonly name: "Cycle phase" | "Ovulation" | "Fertile window";
  readonly value: string;
  readonly result?: string;
  readonly detail?: string;
  readonly text: readonly string[];
}

const isUnsupported = (
  result: Forecast[
    "estimatedCyclePhase" | "estimatedOvulationDate" | "fertileWindowEstimate"],
) =>
  result.kind === "unavailable" && result.reason === "unsupported-cycle-length";

const widestRegularVariation = 9;
const variesALot = "Your cycles vary a lot, so this may shift.";

const isVaryingALot = (basis: ExpectedPeriodEstimate["basis"]) =>
  basis.kind === "recorded-cycles" &&
  basis.longest - basis.shortest > widestRegularVariation;

const variationOf = (basis: ExpectedPeriodEstimate["basis"], usual: string) =>
  isVaryingALot(basis) ? variesALot : usual;

function shownCycleOf<Value>(
  values: readonly Value[],
  lastDayOf: (value: Value) => CalendarDate,
  today: CalendarDate,
) {
  const index = values.findIndex(
    (value) => compareCalendarDates(lastDayOf(value), today) >= 0,
  );
  const value = values[index];
  return value === undefined
    ? undefined
    : { value, inNextCycle: index > 0 ? "This is in your next cycle. " : "" };
}

export function moreEstimatesOf(
  {
    estimatedCyclePhase: phase,
    estimatedOvulationDate: ovulation,
    fertileWindowEstimate: fertile,
    isContraceptionSet,
  }: SecondaryForecast,
  cycleLength: number,
  today: CalendarDate,
): readonly MoreEstimate[] {
  const noEstimate = (name: MoreEstimate["name"]): MoreEstimate => ({
    name,
    value: "No estimate",
    text: [
      `This estimate works for cycles of 24 to 38 days. Yours is ${String(cycleLength)}.`,
    ],
  });
  const pointer = isContraceptionSet
    ? []
    : ["Using hormonal contraception? Turn it on in Settings."];
  const rows: MoreEstimate[] = [];
  if (phase.kind === "available") {
    const { phase: now, lutealStart } = phase.estimate;
    const name = now === "follicular" ? "Follicular phase" : "Luteal phase";
    rows.push({
      name: "Cycle phase",
      value: name,
      result: name,
      detail: `${
        now === "follicular" ? "Luteal phase starts" : "Since"
      } around ${monthDay(lutealStart)}`,
      text: [
        "Your follicular phase runs from the start of your period through ovulation. Your luteal phase follows, until your next period.",
        variationOf(
          phase.basis,
          "Cycles vary, so the change can come earlier or later.",
        ),
        ...pointer,
      ],
    });
  } else if (isUnsupported(phase)) {
    rows.push(noEstimate("Cycle phase"));
  }
  if (ovulation.kind === "available") {
    const shown = shownCycleOf(ovulation.estimate, (date) => date, today);
    if (shown) {
      rows.push({
        name: "Ovulation",
        value: `Around ${monthDay(shown.value, "short")}`,
        result: `Around ${monthDay(shown.value)}`,
        text: [
          `${shown.inNextCycle}Bloom counts back 14 days from ${
            shown.inNextCycle
              ? "the expected period at its end"
              : "your next expected period"
          }.`,
          variationOf(
            ovulation.basis,
            "Cycles vary, so ovulation can come earlier or later.",
          ),
          ...pointer,
        ],
      });
    }
  } else if (isUnsupported(ovulation)) {
    rows.push(noEstimate("Ovulation"));
  }
  if (fertile.kind === "available") {
    const shown = shownCycleOf(fertile.estimate, ({ last }) => last, today);
    if (shown) {
      const { first, last } = shown.value;
      rows.push({
        name: "Fertile window",
        value: dateRange(first, last, "short"),
        result: dateRange(first, last),
        text: [
          `${shown.inNextCycle}The fertile window is the 5 days before ovulation and the day itself.`,
          `${variationOf(
            fertile.basis,
            "Cycles vary, so it can come earlier or later.",
          )} Don’t use it to prevent pregnancy.`,
          ...pointer,
        ],
      });
    }
  } else if (isUnsupported(fertile)) {
    rows.push(noEstimate("Fertile window"));
  }
  return rows;
}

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
        variationOf(basis, cyclesVary),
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
